// folha-metrics — Fase 6
// Retorna métricas agregadas de compliance da folha (últimas 24h) DA EMPRESA
// informada. Consumido por dashboards internos / alertas.
//
// Segurança: JWT obrigatório, RH/admin NESTA empresa (authz.ts), CSRF
// fail-closed, no-store. QA-035: antes o papel era global e as consultas iam
// com service_role sem filtro de tenant — o RH de um cliente via o volume de
// fechamentos e de falhas de folha dos demais.
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { corsHeaders, createErrorResponse, enforceOrigin, createValidationErrorResponse } from '../_shared/contract.ts';
import { uuidPg } from '../_shared/schemas/common.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh, type AdminClient } from '../_shared/authz.ts';
import { safeFetch } from '../_shared/safe-fetch.ts';
import { normalizePayrollAuditAction, PAYROLL_AUDIT_READ_ACTIONS } from './auditActions.ts';

const QuerySchema = z.object({ empresa_id: z.string().trim().pipe(uuidPg('empresa_id inválido')) });

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

const NO_STORE = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const jsonOk = (b: Record<string, unknown>) => new Response(JSON.stringify(b), { status: 200, headers: NO_STORE });

/** Acima disto a contagem sai do banco em vez de ser somada em JavaScript —
 * o teto do PostgREST (1000, ver docs/agentes/arquitetura.md) cortaria a
 * leitura em silêncio e o painel mostraria número menor que o real. */
const TETO_LEITURA = 500;
/** Valores do CHECK de public.idempotency_keys (medido no catálogo). */
const IDEMPOTENCY_STATUS = ['in_progress', 'completed', 'failed'] as const;
/** Endpoints que chamam beginIdempotency (grep em supabase/functions). */
const ENDPOINTS_MONITORADOS = [
  'calcular-folha',
  'fechar-folha',
  'reabrir-folha',
  'processar-ponto',
  'distribuir-holerites',
  'cnab-remessa',
  'pix-lote:criar',
  'enviar-esocial',
  'upload-certificado',
  'importacao:importar',
] as const;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'GET' && req.method !== 'POST') {
    return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
  }
  // QA-039: verifyCsrf deixa GET passar sem checar nada, entao o gate de
  // origem tem de vir antes — sem isso o dashboard da empresa podia ser lido
  // de qualquer pagina com a sessao do funcionario.
  const forbiddenOrigin = enforceOrigin(req);
  if (forbiddenOrigin) return forbiddenOrigin;

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
    if (!jwt) return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: claims, error: claimsErr } = await userClient.auth.getUser();
    if (claimsErr || !claims?.user?.id) return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');

    const userId = claims.user.id;
    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Empresa obrigatória: sem ela a resposta voltaria a ser global.
    const url = new URL(req.url);
    const entrada = QuerySchema.safeParse({ empresa_id: url.searchParams.get('empresa_id') ?? undefined });
    if (!entrada.success) return createValidationErrorResponse(entrada.error, req);
    const empresaId = entrada.data.empresa_id;

    const authz = await requireRh(admin as unknown as AdminClient, userId, empresaId, req);
    if (authz.denied) return authz.denied;

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `folha-metrics:${userId}`, limit: 30, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    // Métricas de idempotência (últimas 24h)
    const { data: idemp, error: idempErr } = await admin
      .from('idempotency_keys')
      .select('status, endpoint')
      .eq('empresa_id', empresaId)
      .gte('created_at', since)
      .limit(TETO_LEITURA);
    if (idempErr) return createErrorResponse('Falha ao ler idempotency', 500, 'IDEMP_ERROR');

    // Acima do teto, somar em JavaScript daria número truncado. Em vez de
    // mentir, conta no banco por valor conhecido (head + count exato): são
    // poucas combinações de status e endpoint, então N consultas baratas.
    const idempByStatus: Record<string, number> = {};
    const idempByEndpoint: Record<string, number> = {};
    let idempTotal = (idemp ?? []).length;
    if (idempTotal >= TETO_LEITURA) {
      idempTotal = 0;
      for (const status of IDEMPOTENCY_STATUS) {
        const { count } = await admin
          .from('idempotency_keys')
          .select('id', { count: 'exact', head: true })
          .eq('empresa_id', empresaId)
          .eq('status', status)
          .gte('created_at', since);
        if (count) idempByStatus[status] = count;
        idempTotal += count ?? 0;
      }
      // Endpoint é aberto (nome da função), mas o conjunto é pequeno e estável.
      for (const endpoint of ENDPOINTS_MONITORADOS) {
        const { count } = await admin
          .from('idempotency_keys')
          .select('id', { count: 'exact', head: true })
          .eq('empresa_id', empresaId)
          .eq('endpoint', endpoint)
          .gte('created_at', since);
        if (count) idempByEndpoint[endpoint] = count;
      }
    } else {
      for (const r of idemp ?? []) {
        idempByStatus[r.status ?? 'unknown'] = (idempByStatus[r.status ?? 'unknown'] ?? 0) + 1;
        idempByEndpoint[r.endpoint ?? 'unknown'] = (idempByEndpoint[r.endpoint ?? 'unknown'] ?? 0) + 1;
      }
    }

    // Métricas de compliance da folha (últimas 24h).
    // Contado no banco (head + count exato), não em JavaScript: a janela não
    // tem limite e a audit_log cresce, então baixar as linhas para somar dava
    // lento/estouro e o painel não carregava. Cinco `count` em paralelo, um por
    // ação, porque o PostgREST não faz GROUP BY. As duas ações legadas
    // (CLOSE/REOPEN) somam no nome atual, igual à normalização de antes.
    const contagens = await Promise.all(
      PAYROLL_AUDIT_READ_ACTIONS.map((acao) =>
        admin
          .from('audit_log')
          .select('id', { count: 'exact', head: true })
          .eq('empresa_id', empresaId)
          .eq('tabela', 'folhas_pagamento')
          .eq('acao', acao)
          .gte('created_at', since)
      ),
    );
    const auditErr = contagens.find((c) => c.error)?.error;
    if (auditErr) return createErrorResponse('Falha ao ler audit', 500, 'AUDIT_ERROR');

    const auditByAcao: Record<string, number> = {};
    let auditTotal = 0;
    contagens.forEach(({ count, error }, i) => {
      if (error || !count) return;
      const acao = normalizePayrollAuditAction(PAYROLL_AUDIT_READ_ACTIONS[i]);
      auditByAcao[acao] = (auditByAcao[acao] ?? 0) + count;
      auditTotal += count;
    });

    // Alertas Slack (opt-in via SLACK_WEBHOOK_URL). No-op se não configurado.
    // Thresholds conservadores; ajustar via env se necessário.
    const conflictCount = idempByStatus['conflict'] ?? 0;
    const failedCount = idempByStatus['failed'] ?? 0;
    const conflictThreshold = Number(Deno.env.get('FOLHA_ALERT_CONFLICT_THRESHOLD') ?? '20');
    const failedThreshold = Number(Deno.env.get('FOLHA_ALERT_FAILED_THRESHOLD') ?? '5');
    const slackUrl = Deno.env.get('SLACK_WEBHOOK_URL');
    let alerted = false;
    if (slackUrl && (conflictCount >= conflictThreshold || failedCount >= failedThreshold)) {
      try {
        await safeFetch(slackUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text:
              `:warning: *Folha — anomalia nas últimas 24h*\n` +
              `• conflitos idempotência: *${conflictCount}* (limite ${conflictThreshold})\n` +
              `• falhas: *${failedCount}* (limite ${failedThreshold})\n` +
              `• eventos folha: ${JSON.stringify(auditByAcao)}`,
          }),
          timeoutMs: 8_000,
          tag: 'webhook',
        });
        alerted = true;
      } catch (e) {
        console.error('[folha-metrics] slack falhou:', (e as Error)?.message);
      }
    }

    return jsonOk({
      empresa_id: empresaId,
      window_hours: 24,
      generated_at: new Date().toISOString(),
      idempotency: {
        total: idempTotal,
        by_status: idempByStatus,
        by_endpoint: idempByEndpoint,
      },
      folha_audit: {
        total: auditTotal,
        by_acao: auditByAcao,
      },
      alerts: {
        slack_configured: Boolean(slackUrl),
        triggered: alerted,
        thresholds: { conflict: conflictThreshold, failed: failedThreshold },
      },
    });
  } catch (e) {
    console.error('[folha-metrics] erro:', (e as Error)?.message);
    return createErrorResponse('Erro interno', 500, 'INTERNAL_ERROR');
  }
});
