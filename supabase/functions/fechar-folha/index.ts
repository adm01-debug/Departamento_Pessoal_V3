// fechar-folha — Onda 40: hardening completo
// - CSRF fail-closed + JWT via getUser()
// - Zod strict (rejeita campos extras / payload injection)
// - Tenant scope obrigatório via user_belongs_to_empresa / is_admin
// - Optimistic locking via coluna `version` (UPDATE ... WHERE version=X)
// - Verificação de integridade financeira: SUM(holerites) vs totais da folha
// - Auditoria BLOQUEANTE não-repudiável (audit_log + hash SHA-256 do snapshot)
// - Cache-Control: no-store em todas as respostas
// - Erros sem vazamento de PII (apenas ids e hashes)

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { corsHeaders, createErrorResponse, validateRequest, enforceOrigin, handlePreflight } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { verifyFolhaIntegrity } from '../_shared/folhaIntegrity.ts';
import { integrityHash } from '../_shared/integrityHash.ts';
import { beginIdempotency, completeIdempotency, failIdempotency, extractIdempotencyKey } from '../_shared/idempotency.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { captureException } from '../_shared/sentry.ts';
import { tryWrite } from '../_shared/db-write.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

// Tolerância delegada a `_shared/folhaIntegrity.ts` (R$ 0,01)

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
  observacoes: z.string().max(500).optional(),
}).strict();




// Contexto da reserva de idempotência desta requisição. Fica fora do try para
// o catch externo poder liberar a chave (etapa 200 do QA).
let idemId: string | null = null;
let clienteAdmin: SupabaseClient | null = null;

// Handler exportado para teste de contrato (etapa 275); servidor só no entrypoint.
export async function handler(req: Request): Promise<Response> {
  // reinício por requisição: o isolate é reaproveitado entre chamadas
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
    const { empresaId, folhaId, version, observacoes } = body!;

    const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    clienteAdmin = admin;

    // Rate limit — fechamento de folha é ação crítica: 5 req / min / usuário
    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `fechar-folha:${userId}`, limit: 5, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // 4) Papel — fechar a folha é ato de RH/admin, não de qualquer pessoa da
    // empresa. O aninhamento anterior (`if !belongs { if !isAdmin 403 }`)
    // equivalia a `belongs || isAdmin`: bastava trabalhar aqui.
    {
      const authz = await requireRh(admin, userId, empresaId, req);
      if (authz.denied) return authz.denied;
    }

    // 5) Carregar folha
    const { data: folha, error: folhaErr } = await admin
      .from('folhas_pagamento')
      .select('id, empresa_id, status, version, total_proventos, total_descontos, total_liquido, total_fgts, competencia')
      .eq('id', folhaId)
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (folhaErr) return createErrorResponse('Erro ao carregar folha', 500, 'FOLHA_LOAD_ERROR');
    if (!folha) return createErrorResponse('Folha não encontrada', 404, 'FOLHA_NOT_FOUND');
    // Fechamento aceita 'aberta' (manual) e 'calculada' (pós calcular-folha):
    // sem a segunda, toda folha calculada no servidor ficaria impossível de fechar.
    if (folha.status !== 'aberta' && folha.status !== 'calculada') {
      return createErrorResponse(
        `Folha não está aberta nem calculada (status atual: ${folha.status})`,
        409, 'FOLHA_NOT_OPEN',
      );
    }
    if (folha.version !== version) {
      return createErrorResponse(
        `Versão desatualizada. Recarregue a folha (esperado: ${folha.version}).`,
        409, 'VERSION_CONFLICT',
      );
    }

<<<<<<< HEAD
    // 5b) Folha calculada antes de sair a tabela oficial não fecha: precisa ser
    // recalculada. A marca é gravada item a item por `calcular-folha` e pela tela.
    const { data: provisorio, error: provErr } = await admin
      .from('folha_itens')
      .select('id')
      .eq('folha_id', folhaId)
      .not('detalhes->tabelas_provisorias', 'is', null)
      .limit(1);
    if (provErr) return createErrorResponse('Erro ao conferir a folha', 500, 'FOLHA_LOAD_ERROR');
    if (provisorio?.length) {
      return createErrorResponse(
        'Folha provisória: recalcule com a tabela oficial antes de fechar.',
        422, 'FOLHA_PROVISORIA',
      );
    }

||||||| 451674af61
=======
    // 5b) Folha calculada antes de sair a tabela oficial não fecha: precisa ser
    // recalculada. A marca é gravada item a item por `calcular-folha` e pela tela.
    const { data: provisorio, error: provErr } = await admin
      .from('folha_itens')
      .select('id')
      .eq('folha_id', folhaId)
      .not('detalhes->tabelas_provisorias', 'is', null)
      .limit(1);
    if (provErr) return createErrorResponse('Erro ao conferir a folha', 500, 'FOLHA_LOAD_ERROR');
    if (provisorio?.length) {
      return createErrorResponse(
        'Folha provisória: recalcule com a tabela oficial antes de fechar.',
        422, 'FOLHA_PROVISORIA',
      );
    }

    // 5c) Líquido negativo só fecha com a decisão do RH para aquele valor. O gatilho
    // trg_folha_negativa_nao_fecha é a trava; aqui a recusa sai com o motivo.
    const { data: negativos, error: negErr } = await admin
      .from('folha_itens')
      .select('colaborador_id, total_liquido')
      .eq('folha_id', folhaId)
      .lt('total_liquido', 0);
    if (negErr) return createErrorResponse('Erro ao conferir a folha', 500, 'FOLHA_LOAD_ERROR');
    if (negativos?.length) {
      const { data: decisoes, error: decErr } = await admin
        .from('folha_liquido_negativo')
        .select('colaborador_id, valor_liquido')
        .eq('folha_id', folhaId);
      if (decErr) return createErrorResponse('Erro ao conferir a folha', 500, 'FOLHA_LOAD_ERROR');
      const chave = (c: unknown, v: unknown) => `${c}|${Number(v).toFixed(2)}`;
      const decididos = new Set((decisoes ?? []).map((d) => chave(d.colaborador_id, d.valor_liquido)));
      const semDecisao = negativos.filter((n) => !decididos.has(chave(n.colaborador_id, n.total_liquido))).length;
      if (semDecisao > 0) {
        return createErrorResponse(
          `Folha não encerrada: ${semDecisao} pessoa(s) com líquido negativo sem decisão do RH.`,
          422, 'FOLHA_LIQUIDO_NEGATIVO',
        );
      }
    }

>>>>>>> origin/claude/feat-lote3-261229-1055
    // 6) Integridade financeira: holerites + folha_itens (cruzamento duplo)
    const integrity = await verifyFolhaIntegrity(admin, folhaId, folha);
    if (!integrity.ok) {
      const httpStatus = integrity.code === 'FOLHA_EMPTY' ? 422 : 422;
      console.warn('[fechar-folha] integrity failure', {
        folha_id: folhaId,
        code: integrity.code,
        details: integrity.details,
      });
      return createErrorResponse(
        'Integridade financeira violada',
        httpStatus,
        integrity.code,
      );
    }

    const { sum_proventos: sumProv, sum_descontos: sumDesc, sum_liquido: sumLiq, sum_fgts: sumFgts, holerites_count: count, itens_count: itensCount } = integrity;

    // Claim only after every deterministic authorization/precondition check,
    // immediately before the optimistic business mutation.
    const idemKey = extractIdempotencyKey(req, body);
    // Etapa 200 do QA (ER-29): guarda o id da reserva. Sem isto o catch
    // externo devolvia 500 deixando a chave em 'in_progress', que o módulo
    // trata como terminal — a mesma tentativa ficava bloqueada por 5 minutos
    // e depois virava IDEMPOTENCY_STATE_INDETERMINATE, exigindo suporte.
    const idem = await beginIdempotency(admin, {
      endpoint: 'fechar-folha',
      key: idemKey,
      requestBody: body,
      empresaId,
      userId,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;
    idemId = idem.id ?? null;

    // 7) Optimistic lock update
    const closedAt = new Date().toISOString();
    const { data: updated, error: updErr } = await admin
      .from('folhas_pagamento')
      .update({
        status: 'fechada',
        data_fechamento: closedAt,
        fechada_por: userId,
        observacoes: observacoes ?? null,
        version: folha.version + 1,
        updated_at: closedAt,
      })
      .eq('id', folhaId)
      .eq('version', folha.version)
      .in('status', ['aberta', 'calculada'])
      .select('id, version')
      .maybeSingle();

    if (updErr) return createErrorResponse('Erro ao fechar folha', 500, 'FOLHA_UPDATE_ERROR');
    if (!updated) {
      // Corrida perdida — outro processo modificou a folha
      return createErrorResponse(
        'Folha foi alterada por outro processo. Recarregue e tente novamente.',
        409, 'VERSION_CONFLICT',
      );
    }

    // 8) Warning não bloqueante: provisões mensais
    const warnings: string[] = [];
    try {
      const { count: provCount } = await admin
        .from('provisoes_mensais')
        .select('id', { count: 'exact', head: true })
        .eq('empresa_id', empresaId)
        .eq('competencia', folha.competencia);
      if ((provCount ?? 0) === 0) {
        warnings.push('PROVISOES_AUSENTES');
      }
    } catch { /* warning apenas */ }

    // 9) Auditoria bloqueante não-repudiável
    const snapshot = {
      folhaId,
      empresaId,
      competencia: folha.competencia,
      status_anterior: folha.status,
      status_novo: 'fechada',
      version_anterior: folha.version,
      version_nova: updated.version,
      total_proventos: sumProv,
      total_descontos: sumDesc,
      total_liquido: sumLiq,
      total_fgts: sumFgts,
      holerites_count: count,
      itens_count: itensCount,
      user_id: userId,
      closed_at: closedAt,
    };
    const auditHash = await integrityHash(snapshot);

    const { error: auditErr } = await admin.from('audit_log').insert({
      tabela: 'folhas_pagamento',
      registro_id: folhaId,
      acao: 'PAYROLL_CLOSE',
      dados_anteriores: { status: folha.status, version: folha.version },
      dados_novos: { ...snapshot, audit_hash: auditHash },
      user_id: userId,
      user_email: userEmail || null,
    });
    if (auditErr) {
      // Etapa 196 do QA (ER-16): a compensação era um `update` sem checagem e
      // a resposta afirmava "fechamento revertido" mesmo se ele falhasse — a
      // folha continuava fechada e o RH lia que não estava. O `.eq('version')`
      // também precisa ser conferido: zero linhas afetadas (outra requisição
      // já mudou a versão) é falha de reversão, não sucesso.
      const reversao = await tryWrite('fechar-folha:reverter-fechamento', admin
        .from('folhas_pagamento')
        .update({
          status: folha.status,
          data_fechamento: null,
          fechada_por: null,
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
          new Error(`Reversão do fechamento falhou: ${reversao.error ?? 'nenhuma linha afetada'}`),
          { fn: 'fechar-folha', folha_id: folhaId, version: updated.version },
        );
        return createErrorResponse(
          'A auditoria falhou e NÃO foi possível desfazer o fechamento. A folha pode estar fechada sem registro de auditoria — acione o suporte com o id da folha.',
          500,
          'ROLLBACK_FAILED',
        );
      }
      return createErrorResponse(
        'Auditoria falhou — o fechamento foi desfeito e a folha voltou ao estado anterior',
        500,
        'AUDIT_FAILED',
      );
    }

    const okBody = {
      ok: true,
      folha_id: folhaId,
      version: updated.version,
      audit_hash: auditHash,
      warnings,
    };
    await completeIdempotency(admin, idem.id, 200, okBody);
    return jsonOk(okBody, 200, { 'X-Audit-Hash': auditHash });
  } catch (e) {
    console.error('[fechar-folha] erro inesperado:', (e as Error)?.message);
    // Liberar a chave: o erro inesperado acontece depois da reserva, e a
    // reserva não pode sobreviver a ele. Vem depois das compensações da
    // etapa 196, que já disseram na resposta se houve reversão.
    if (idemId && clienteAdmin) await failIdempotency(clienteAdmin, idemId);
    return createErrorResponse('Erro interno. Nenhuma nova tentativa de fechamento ficou bloqueada — verifique o estado da folha antes de repetir.', 500, 'INTERNAL_ERROR');
  }
}

if (import.meta.main) serve(handler);
