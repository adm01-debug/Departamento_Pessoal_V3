/**
 * admin-retencao-auditoria — mostra a política de retenção automática do
 * `dp_audit_log` (anonimizar/apagar) para quem é admin.
 *
 * `dp_retention_policy` só tem a policy `service_role_only_retention` (RLS
 * ALL para `service_role`): nenhum usuário autenticado, nem admin, consegue
 * ler a linha pelo client. Dois jobs do pg_cron (`dp-retention-anonymize-90d`,
 * `dp-retention-delete-730d`) chamam `dp_run_retention(id)` todo dia às 3h/4h
 * e não existia nenhuma tela para ver o que eles fariam, se estão ligados
 * (`enabled`) ou quando rodaram pela última vez — só dava para saber lendo o
 * banco direto.
 *
 * Só leitura por enquanto: ligar/desligar a política ou disparar
 * `dp_run_retention` manualmente abre um caminho novo para apagar o próprio
 * log de auditoria, e isso fica para o dono decidir.
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { createErrorResponse, createValidationErrorResponse, enforceOrigin, handlePreflight, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { isAdmin } from '../_shared/authz.ts';
import type { AdminClient } from '../_shared/authz.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';

export const CorpoSchema = z.object({ acao: z.literal('listar') }).strict();

export async function handler(req: Request): Promise<Response> {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  const forbidden = enforceOrigin(req);
  if (forbidden) return forbidden;

  if (req.method !== 'POST') {
    return createErrorResponse('Método não permitido', 405, 'METHOD_NOT_ALLOWED', undefined, req);
  }

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return createErrorResponse('Função sem configuração de ambiente', 503, 'NAO_CONFIGURADA', undefined, req);
    }

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    const chamador = userData?.user;
    if (userErr || !chamador) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (!(await isAdmin(admin as unknown as AdminClient, chamador.id))) {
      return createErrorResponse('Ação restrita a administrador', 403, 'FORBIDDEN', undefined, req);
    }

    const { body: bruto, errorResponse } = await parseJsonBody(req);
    if (errorResponse) return errorResponse;
    const parsed = CorpoSchema.safeParse(bruto);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);

    const rate = await checkRateLimit(admin, {
      key: `admin-retencao-auditoria:listar:${chamador.id}`,
      limit: 60,
      windowSec: 60,
    });
    if (!rate.allowed) return rateLimitResponse(rate, req);

    const { data, error } = await admin
      .from('dp_retention_policy')
      .select(
        'id, table_name, retention_days, action, dry_run, enabled, last_run_at, last_run_count, notes, target_columns',
      )
      .order('retention_days', { ascending: true });
    if (error) {
      return createErrorResponse('Não foi possível listar as políticas de retenção', 502, 'LISTAGEM_FALHOU', undefined, req);
    }

    return new Response(JSON.stringify({ politicas: data ?? [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[admin-retencao-auditoria] erro:', err instanceof Error ? err.message : 'desconhecido');
    return createErrorResponse('Erro interno', 500, 'INTERNAL_ERROR', undefined, req);
  }
}

if (import.meta.main) serve(handler);
