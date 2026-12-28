import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { isAdmin, requireRh, type AdminClient } from '../_shared/authz.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { corsHeaders, createErrorResponse, parseJsonBody, createValidationErrorResponse } from '../_shared/contract.ts';

/**
 * Integrações externas — Edge Function endurecida.
 *
 * Simulação de cenários cobertos:
 *  1. Requisição sem JWT → 401.
 *  2. JWT válido mas sem papel de RH/admin na empresa → 403.
 *  3. Payload sem `action` ou com `action` fora do whitelist → 400.
 *  4. Payload sem `empresaId` (uuid inválido) → 400.
 *  5. CSRF ausente/origem inválida em POST → 403.
 *  6. Erros internos → 500 + captureException + sem vazamento de stack.
 *  7. Ação `ping` funciona apenas para telemetria (não toca dados).
 *  8. Ação `sync` grava log de integração escopo tenant.
 */

const BodySchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('ping'),
    empresaId: z.string().uuid(),
  }),
  z.object({
    action: z.literal('sync'),
    empresaId: z.string().uuid(),
    provider: z.enum(['esocial', 'resend', 'webhook_generic']),
    payload: z.record(z.unknown()).optional(),
  }),
  z.object({
    action: z.literal('status'),
    empresaId: z.string().uuid(),
    provider: z.enum(['esocial', 'resend', 'webhook_generic']).optional(),
  }),
]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ success: false, error: 'Method not allowed' }, 405);

  try {
    // 1. CSRF fail-closed em state-changing
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    // 2. Auth JWT obrigatória
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ success: false, error: 'Autenticação obrigatória' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return json({ success: false, error: 'Sessão inválida' }, 401);
    }
    const userId = userData.user.id;

    // 3. Zod validation
    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const body = parsed.data;

    // 4. Tenant scope — service key para RPCs de autorização
    const admin = createClient(supabaseUrl, serviceKey);
    const authz = await requireRh(admin as unknown as AdminClient, userId, body.empresaId, req);
    if (authz.denied) return authz.denied;

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `integracao:${userId}`, limit: 20, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // 5. Dispatch de ação
    if (body.action === 'ping') {
      return json({
        success: true,
        data: { pong: true, timestamp: new Date().toISOString(), empresaId: body.empresaId },
      });
    }

    if (body.action === 'status') {
      // A tabela integracoes é do sistema inteiro: mesma regra dela, só administrador.
      if (!(await isAdmin(admin as unknown as AdminClient, userId))) {
        return createErrorResponse('Ação restrita a administrador', 403, 'FORBIDDEN', undefined, req);
      }
      const query = admin
        .from('integracoes')
        .select('id, nome, tipo, ativa, ultima_sincronizacao');
      if (body.provider) query.eq('tipo', body.provider);
      const { data, error } = await query.limit(50);
      if (error) throw error;
      return json({ success: true, data });
    }

    // action === 'sync'
    // Etapa 093 do QA: nada consome integracao_logs e nao existe fila nem
    // provedor implementado. Antes a rota respondia queued:true e o chamador
    // acreditava que havia sincronizado. Agora ela diz a verdade (501).
    // Falta, para virar funcionalidade: consumidor da fila, provedor
    // e contrato de payload do sincronismo. O Bitrix24 foi descontinuado
    // (RB-206) e nao e mais aceito como provedor.
    const { error: logErr } = await admin.from('integracao_logs').insert({
      empresa_id: body.empresaId,
      tipo: body.provider,
      payload: body.payload ?? {},
      user_id: userId,
      status: 'nao_implementado',
    });
    if (logErr) {
      // Fallback: não bloqueia a resposta se a tabela auxiliar estiver indisponível
      console.warn('[integracao] falha ao gravar log:', logErr.message);
    }

    await admin.from('audit_log').insert({
      tabela: 'integracoes',
      registro_id: body.empresaId,
      acao: 'SYSTEM_ACTION',
      user_id: userId,
      dados_novos: { evento: 'SYNC_INTEGRATION', provider: body.provider, hasPayload: !!body.payload },
    });

    return createErrorResponse(
      'Sincronizacao automatica de integracoes nao implementada',
      501,
      'NOT_IMPLEMENTED',
      undefined,
      req,
    );
  } catch (error: unknown) {
    // IN-25: o detalhe do erro (nome de tabela, URL interna, codigo Postgres)
    // vai para o Sentry e NAO para o cliente.
    captureException(error, { fn: 'integracao' });
    return createErrorResponse('Erro interno ao processar a integracao', 500, 'INTERNAL_ERROR', undefined, req);
  }
}

if (import.meta.main) serve(handler);
