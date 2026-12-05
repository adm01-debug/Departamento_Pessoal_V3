// reabrir-folha — Onda 40: hardening completo
// - CSRF fail-closed + JWT via getUser()
// - Zod strict: motivo obrigatório (10..500), override_esocial opcional
// - Tenant scope obrigatório via user_belongs_to_empresa / is_admin
// - Optimistic locking via coluna `version`
// - Bloqueios de compliance:
//     * ESOCIAL_LOCK: folha com esocial_status='enviado' exige override_esocial + role admin
//     * AUDIT_WINDOW_LOCK: reabertura > 90 dias do fechamento exige role admin
// - Auditoria BLOQUEANTE não-repudiável com snapshot pré-reabertura + hash SHA-256
// - Cache-Control: no-store em todas as respostas

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { corsHeaders, createErrorResponse, validateRequest, enforceOrigin, handlePreflight } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { avaliarReabertura } from './guardaReabertura.ts';
import { verifyFolhaIntegrity } from '../_shared/folhaIntegrity.ts';
import { integrityHash } from '../_shared/integrityHash.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { captureException } from '../_shared/sentry.ts';
import { tryWrite } from '../_shared/db-write.ts';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';


const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

const AUDIT_WINDOW_DAYS = 90;

const NO_STORE = {
  ...corsHeaders,
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

const jsonOk = (body: Record<string, unknown>, status = 200, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { ...NO_STORE, ...extra } });

const BodySchema = z.object({
  empresaId: z.string().uuid(),
  folhaId: z.string().uuid(),
  version: z.number().int().nonnegative(),
  motivo: z.string().trim().min(10, 'Motivo deve ter ao menos 10 caracteres').max(500),
  override_esocial: z.boolean().optional().default(false),
}).strict();




// Etapa 200 do QA (ER-29): o catch externo precisa liberar a reserva de
// idempotência; sem id acessível a chave ficava em 'in_progress'.
let idemId: string | null = null;
let clienteAdmin: SupabaseClient | null = null;

serve(async (req: Request): Promise<Response> => {
  idemId = null;
  clienteAdmin = null;
  const __pf = handlePreflight(req); if (__pf) return __pf;
  const __og = enforceOrigin(req); if (__og) return __og;if (req.method !== 'POST') {
    return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED');
  }

  try {
    // 1) CSRF fail-closed
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    // 2) JWT (getUser — validação server-side da sessão)
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: claimsData, error: claimsErr } = await userClient.auth.getUser();
    const aal = requireAal2(req); if (!aal.ok) return aal.response!;
    if (claimsErr || !claimsData?.user?.id) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
    }
    const userId = claimsData.user.id;
    const userEmail = (claimsData.user.email ?? '');

    // 3) Validação Zod strict
    const { data: body, errorResponse } = await validateRequest(req, BodySchema);
    if (errorResponse) return errorResponse;
    const { empresaId, folhaId, version, motivo, override_esocial } = body!;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    clienteAdmin = admin;

    // 4) Papel — reabrir folha fechada é ato de RH/admin. O gate anterior era
    // um OU com o vínculo, então qualquer colaborador reabria a folha.
    // `isAdmin` continua necessário adiante: ele libera overrides (reabrir
    // fora da janela de auditoria), privilégio que o RH comum não tem.
    const authz = await requireRh(admin, userId, empresaId, req);
    if (authz.denied) return authz.denied;
    const isAdmin = authz.isAdmin;

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `reabrir-folha:${userId}`, limit: 10, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // 5) Carregar folha
    const { data: folha, error: folhaErr } = await admin
      .from('folhas_pagamento')
      .select('id, empresa_id, status, version, competencia, data_fechamento, esocial_status, total_proventos, total_descontos, total_liquido')
      .eq('id', folhaId)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (folhaErr) return createErrorResponse('Erro ao carregar folha', 500, 'FOLHA_LOAD_ERROR');
    if (!folha) return createErrorResponse('Folha não encontrada', 404, 'FOLHA_NOT_FOUND');
    if (folha.status !== 'fechada') {
      return createErrorResponse(
        `Folha não está fechada (status atual: ${folha.status})`,
        409, 'FOLHA_NOT_CLOSED',
      );
    }
    if (folha.version !== version) {
      return createErrorResponse(
        `Versão desatualizada (esperado: ${folha.version})`,
        409, 'VERSION_CONFLICT',
      );
    }

    // 5.5) Itens já pagos: reabrir uma folha com item pago permite recalcular,
    // alterar valor e pagar de novo — e o holerite que serviu de prova do
    // pagamento deixa de existir. Mesma trava e mesmo código do recálculo
    // (`calcular-folha`), para o front tratar os dois casos igual. Fica antes
    // do eSocial: nenhum override libera reabrir dinheiro já pago.
    const { data: itensPagos, error: itensPagosErr } = await admin
      .from('folha_itens')
      .select('colaborador_id')
      .eq('folha_id', folhaId)
      .eq('status_pagamento', 'pago')
      .limit(1);

    if (itensPagosErr) return createErrorResponse('Erro ao verificar itens pagos', 500, 'ITENS_LOAD_ERROR');

    // Etapa 118: a decisão mora em `guardaReabertura.ts`, provada por teste —
    // é a única forma de uma refatoração futura não remover a trava em silêncio.
    const guarda = avaliarReabertura({
      itensPagos: (itensPagos ?? []).map((i: { colaborador_id: string }) => i.colaborador_id),
      esocialStatus: folha.esocial_status,
      overrideEsocial: Boolean(override_esocial),
      isAdmin: isAdmin === true,
      dataFechamento: folha.data_fechamento,
      agoraMs: Date.now(),
      janelaAuditoriaDias: AUDIT_WINDOW_DAYS,
    });
    if (!guarda.permitido) {
      return createErrorResponse(
        guarda.mensagem,
        guarda.status,
        guarda.code,
        guarda.fields.length ? guarda.fields : undefined,
      );
    }

    // 7.5) Pré-check de integridade financeira (não bloqueante: reabrir pode
    // ser justamente para corrigir divergências). Registrado no snapshot para
    // rastreabilidade e para permitir comparação pós-recálculo.
    const integrity = await verifyFolhaIntegrity(admin, folhaId, folha);
    const integritySnapshot = integrity.ok
      ? {
          ok: true as const,
          holerites_count: integrity.holerites_count,
          itens_count: integrity.itens_count,
          sum_proventos: integrity.sum_proventos,
          sum_descontos: integrity.sum_descontos,
          sum_liquido: integrity.sum_liquido,
          sum_fgts: integrity.sum_fgts,
        }
      : { ok: false as const, code: integrity.code, details: integrity.details };
    const integrityWarnings = integrity.ok ? [] : [`INTEGRITY_${integrity.code}`];

    // Claim immediately before mutation; validation/compliance failures above
    // must not poison the key with an ambiguous in_progress record.
    const idemKey = extractIdempotencyKey(req, body);
    const idem = await beginIdempotency(admin, {
      endpoint: 'reabrir-folha',
      key: idemKey,
      requestBody: { empresaId, folhaId, version, motivo, override_esocial },
      empresaId,
      userId,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;
    idemId = idem.id ?? null;

    // 8) Optimistic lock update
    const reopenedAt = new Date().toISOString();
    const { data: updated, error: updErr } = await admin
      .from('folhas_pagamento')
      .update({
        status: 'aberta',
        reaberta_em: reopenedAt,
        reaberta_por: userId,
        motivo_reabertura: motivo,
        // Etapa 311: reabrir DESFAZ o fechamento. Sem limpar os dois campos,
        // qualquer relatório que olhe a data de fechamento (ou quem fechou)
        // continua vendo a competência como fechada depois de reaberta.
        // `reaberta_em`/`reaberta_por`/`motivo_reabertura` são o registro da
        // reabertura e ficam; `fechar-folha` regrava os dois no próximo fechamento.
        data_fechamento: null,
        fechada_por: null,
        version: folha.version + 1,
        updated_at: reopenedAt,
      })
      .eq('id', folhaId)
      .eq('version', folha.version)
      .eq('status', 'fechada')
      .select('id, version')
      .maybeSingle();

    if (updErr) return createErrorResponse('Erro ao reabrir folha', 500, 'FOLHA_UPDATE_ERROR');
    if (!updated) {
      return createErrorResponse(
        'Folha foi alterada por outro processo. Recarregue e tente novamente.',
        409, 'VERSION_CONFLICT',
      );
    }

    // 9) Auditoria bloqueante não-repudiável (snapshot pré-reabertura)
    const snapshot = {
      folhaId,
      empresaId,
      competencia: folha.competencia,
      status_anterior: 'fechada',
      status_novo: 'aberta',
      version_anterior: folha.version,
      version_nova: updated.version,
      total_proventos: Number(folha.total_proventos ?? 0),
      total_descontos: Number(folha.total_descontos ?? 0),
      total_liquido: Number(folha.total_liquido ?? 0),
      esocial_status: folha.esocial_status,
      override_esocial: Boolean(override_esocial),
      motivo,
      data_fechamento_anterior: folha.data_fechamento,
      integrity_precheck: integritySnapshot,
      user_id: userId,
      reopened_at: reopenedAt,
    };
    const auditHash = await integrityHash(snapshot);

    const { error: auditErr } = await admin.from('audit_log').insert({
      tabela: 'folhas_pagamento',
      registro_id: folhaId,
      acao: 'PAYROLL_REOPEN',
      dados_anteriores: {
        status: 'fechada',
        version: folha.version,
        data_fechamento: folha.data_fechamento,
        esocial_status: folha.esocial_status,
      },
      dados_novos: { ...snapshot, audit_hash: auditHash },
      user_id: userId,
      user_email: userEmail || null,
    });
    if (auditErr) {
      // Etapa 196 do QA (ER-16): mesma correção do fechar-folha — a reabertura
      // não pode ser dada como desfeita sem conferir a compensação.
      const reversao = await tryWrite('reabrir-folha:reverter-reabertura', admin
        .from('folhas_pagamento')
        .update({
          status: 'fechada',
          reaberta_em: null,
          reaberta_por: null,
          motivo_reabertura: null,
          version: folha.version,
          updated_at: new Date().toISOString(),
        })
        .eq('id', folhaId)
        .eq('version', updated.version)
        .select('id'));
      const revertido = reversao.ok && Array.isArray(reversao.data) && reversao.data.length === 1;
      await failIdempotency(admin, idem.id);
      if (!revertido) {
        captureException(
          new Error(`Reversão da reabertura falhou: ${reversao.error ?? 'nenhuma linha afetada'}`),
          { fn: 'reabrir-folha', folha_id: folhaId, version: updated.version },
        );
        return createErrorResponse(
          'A auditoria falhou e NÃO foi possível desfazer a reabertura. A folha pode estar reaberta sem registro de auditoria — acione o suporte com o id da folha.',
          500,
          'ROLLBACK_FAILED',
        );
      }
      return createErrorResponse(
        'Auditoria falhou — a reabertura foi desfeita e a folha voltou a fechada',
        500,
        'AUDIT_FAILED',
      );
    }

    const successBody = {
      ok: true,
      folha_id: folhaId,
      version: updated.version,
      audit_hash: auditHash,
      warnings: integrityWarnings,
      integrity_precheck: integritySnapshot,
    };
    await completeIdempotency(admin, idem.id, 200, successBody);
    return jsonOk(successBody, 200, { 'X-Audit-Hash': auditHash });

  } catch (e) {
    console.error('[reabrir-folha] erro inesperado:', (e as Error)?.message);
    if (idemId && clienteAdmin) await failIdempotency(clienteAdmin, idemId);
    return createErrorResponse('Erro interno. Nenhuma nova tentativa de reabertura ficou bloqueada — verifique o estado da folha antes de repetir.', 500, 'INTERNAL_ERROR');
  }
});
