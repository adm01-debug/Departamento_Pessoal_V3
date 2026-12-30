// Leitura e gravação da configuração de WhatsApp de uma empresa sem expor a
// api_key da Evolution API ao browser (QA-042).
//
// Antes desta função, o formulário lia `whatsapp_config` direto pelo
// PostgREST com `select('*')` e o segredo chegava ao DevTools de qualquer
// admin/RH. Agora o navegador só vê `whatsapp_config_publica()` (booleano
// "chave configurada") e grava pela RPC `salvar_whatsapp_config`, que cifra no
// servidor. Esta função existe para quem roda com `service_role` e precisa da
// chave em claro — hoje ninguém pelo browser.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { validateRequest, corsHeaders, createErrorResponse, getCorsHeaders, enforceOrigin } from '../_shared/contract.ts';
import { uuidPg } from '../_shared/schemas/common.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { captureException } from '../_shared/sentry.ts';

// Tipo anotado de proposito: sem a anotacao o TypeScript desiste da inferencia
// do zod 3 neste shape (TS2589) e o `validateRequest` perde o tipo do corpo.
type WhatsappConfigBody = {
  action: 'status' | 'salvar';
  empresa_id: string;
  instancia_url?: string | null;
  instancia_nome?: string | null;
  api_key?: string;
  habilitado?: boolean;
  notificar_ponto?: boolean;
  notificar_ferias?: boolean;
  notificar_holerite?: boolean;
  canal_mensagem?: 'zapp' | 'evolution' | 'auto';
  permitir_whatsapp_pessoal?: boolean;
};

const bodySchema: z.ZodType<WhatsappConfigBody> = z.object({
  action: z.enum(['status', 'salvar']),
  empresa_id: uuidPg(),
  instancia_url: z.string().url().max(500).nullable().optional(),
  instancia_nome: z.string().max(200).nullable().optional(),
  api_key: z.string().max(500).optional(),
  habilitado: z.boolean().optional(),
  notificar_ponto: z.boolean().optional(),
  notificar_ferias: z.boolean().optional(),
  notificar_holerite: z.boolean().optional(),
  // Canal de mensagem ao colaborador: Zapp Web V2 é o padrão; o WhatsApp
  // pessoal só entra como reserva autorizada (decisão do dono, 14/12/2026).
  canal_mensagem: z.enum(['zapp', 'evolution', 'auto']).optional(),
  permitir_whatsapp_pessoal: z.boolean().optional(),
}).strict();

function jsonResponse(body: unknown, status = 200, req?: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

serve(async (req): Promise<Response> => {
  const preflight = req.method === 'OPTIONS' ? new Response('ok', { headers: corsHeaders }) : null;
  if (preflight) return preflight;
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Method not allowed' }, 405, req);

  const origem = enforceOrigin(req);
  if (origem) return origem;

  const csrf = await verifyCsrf(req.clone());
  if (!csrf.ok) return csrf.response!;

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
  const rl = await checkRateLimit(admin, {
    key: `whatsapp-config:${userData.user.id}`,
    limit: 30,
    windowSec: 60,
  });
  if (!rl.allowed) return rateLimitResponse(rl, req);

  const { data: body, errorResponse } = await validateRequest(req, bodySchema);
  if (errorResponse) return errorResponse;
  const payload = body!;

  const authz = await requireRh(admin, userData.user.id, payload.empresa_id, req);
  if (authz.denied) return authz.denied;

  try {
    if (payload.action === 'status') {
      const { data, error } = await admin.rpc('whatsapp_config_publica');
      if (error) throw error;
      const linha = (data ?? []).find(
        (r: { empresa_id?: string }) => r.empresa_id === payload.empresa_id,
      );
      return jsonResponse({ success: true, data: linha ?? null }, 200, req);
    }

    const { error } = await admin.rpc('salvar_whatsapp_config', {
      _empresa_id: payload.empresa_id,
      _instancia_url: payload.instancia_url ?? null,
      _instancia_nome: payload.instancia_nome ?? null,
      _api_key: payload.api_key && payload.api_key.trim() ? payload.api_key.trim() : null,
      _habilitado: payload.habilitado ?? true,
      _notificar_ponto: payload.notificar_ponto ?? false,
      _notificar_ferias: payload.notificar_ferias ?? false,
      _notificar_holerite: payload.notificar_holerite ?? false,
      _canal_mensagem: payload.canal_mensagem ?? 'auto',
      _permitir_whatsapp_pessoal: payload.permitir_whatsapp_pessoal ?? true,
    });
    if (error) throw error;

    const { data, error: erroLeitura } = await admin.rpc('whatsapp_config_publica');
    if (erroLeitura) throw erroLeitura;
    const linha = (data ?? []).find(
      (r: { empresa_id?: string }) => r.empresa_id === payload.empresa_id,
    );
    return jsonResponse({ success: true, data: linha ?? null }, 200, req);
  } catch (e) {
    captureException(e, { fn: 'whatsapp-config' });
    return createErrorResponse('Não foi possível salvar a configuração de WhatsApp', 500, 'INTERNAL', undefined, req);
  }
});
