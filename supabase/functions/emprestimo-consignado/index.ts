// Onda 30 — Empréstimo consignado hardened
// - CSRF + JWT + tenant scope
// - Cálculo Tabela Price server-side em BigInt centavos (elimina drift)
// - Bloqueio margem consignável 35%
// - Convênio ativo e da mesma empresa
// - Prazo ≤ 84 meses, taxa 0-15%/mês

import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { mustWrite } from '../_shared/db-write.ts';
import { captureException } from '../_shared/sentry.ts';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';

const noStore = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const MARGEM_CONSIGNAVEL_PCT = 35;

const bodySchema = z.object({
  empresa_id: z.string().uuid(),
  colaborador_id: z.string().uuid(),
  convenio_id: z.string().uuid().optional().nullable(),
  instituicao_financeira: z.string().min(1).max(140),
  valor_principal_centavos: z.number().int().positive().max(1_000_000_000), // R$ 10M cap
  taxa_juros_mensal: z.number().min(0).max(15), // %
  prazo_meses: z.number().int().min(1).max(84),
  observacoes: z.string().max(500).optional(),
  // Declarados porque o helper aceita a chave pelo corpo quando o preflight
  // não deixa passar header custom (_shared/idempotency.ts).
  idempotency_key: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

/** Tabela Price em centavos com precisão inteira. Retorna parcela arredondada (banker rounding simples). */
function calcularParcelaPrice(principalCentavos: bigint, taxaMensal: number, n: number): bigint {
  if (taxaMensal === 0) {
    return (principalCentavos + BigInt(n) - 1n) / BigInt(n);
  }
  // pmt = P * i / (1 - (1+i)^-n)   — usar float p/ fator, depois arredondar
  const i = taxaMensal / 100;
  const fator = i / (1 - Math.pow(1 + i, -n));
  const pmtFloat = Number(principalCentavos) * fator;
  return BigInt(Math.round(pmtFloat));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } },
    );
    const service = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    const { data: claims, error: claimsErr } = await supabase.auth.getUser();
    if (claimsErr || !claims?.user?.id) {
      return createErrorResponse('Não autenticado', 401, 'UNAUTHORIZED');
    }
    const aal = requireAal2(req); if (!aal.ok) return aal.response!;
    const userId = claims.user.id;

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;

    const parsed = bodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const p = parsed.data;

    // Tenant scope
    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      const authz = await requireRh(service, userId, p.empresa_id, req);
      if (authz.denied) return authz.denied;
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(service, { key: `emprestimo-consignado:${userId}`, limit: 10, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Colaborador ativo com salário
    const { data: colab, error: colabErr } = await service
      .from('colaboradores')
      .select('id, empresa_id, status, salario_base')
      .eq('id', p.colaborador_id)
      .eq('empresa_id', p.empresa_id)
      .maybeSingle();
    if (colabErr) throw colabErr;
    if (!colab) return createErrorResponse('Colaborador não encontrado', 404, 'NOT_FOUND');
    if (colab.status !== 'ativo') {
      return createErrorResponse('Colaborador não está ativo', 422, 'INACTIVE_EMPLOYEE');
    }

    const salarioCentavos = BigInt(Math.round(Number(colab.salario_base ?? 0) * 100));
    if (salarioCentavos <= 0n) {
      return createErrorResponse('Salário base inválido', 422, 'INVALID_SALARY');
    }

    // Convênio (opcional): se informado, precisa ser ativo e da empresa
    if (p.convenio_id) {
      const { data: conv } = await service
        .from('convenios')
        .select('id, ativo, empresa_id')
        .eq('id', p.convenio_id)
        .maybeSingle();
      if (!conv || conv.empresa_id !== p.empresa_id || !conv.ativo) {
        return createErrorResponse(
          'Convênio inválido, inativo ou de outra empresa',
          422, 'INVALID_COVENANT',
        );
      }
    }

    // Parcela do novo empréstimo (Price em centavos)
    const parcelaCentavos = calcularParcelaPrice(
      BigInt(p.valor_principal_centavos), p.taxa_juros_mensal, p.prazo_meses,
    );

    // Etapa 145 do QA: verificacao da margem e insert na MESMA transacao, no
    // banco. Somar por SELECT e inserir depois deixava dois pedidos simultaneos
    // passarem cada um pela margem isoladamente. A RPC trava a margem do
    // colaborador (advisory lock) e recusa o que estourar o limite.
    const valorTotalCentavos = parcelaCentavos * BigInt(p.prazo_meses);

    // O advisory lock da RPC serializa pedidos SIMULTÂNEOS do mesmo
    // colaborador, mas não protege o retry que chega DEPOIS do commit: a
    // segunda chamada passa pela margem (se couber) e cria um segundo
    // empréstimo. `emprestimos_consignados` só tem PK(id) — não há índice
    // único que barre, ao contrário de `adiantamentos_salariais`, que tem
    // `ux_adiantamentos_ativos_competencia`. Daí a chave de idempotência.
    // Sem chave, `beginIdempotency` devolve `skipped` e nada muda.
    const idemKey = extractIdempotencyKey(req, p);
    const idem = await beginIdempotency(service, {
      endpoint: 'emprestimo-consignado',
      key: idemKey,
      requestBody: {
        empresa_id: p.empresa_id,
        colaborador_id: p.colaborador_id,
        instituicao_financeira: p.instituicao_financeira,
        valor_principal_centavos: p.valor_principal_centavos,
        taxa_juros_mensal: p.taxa_juros_mensal,
        prazo_meses: p.prazo_meses,
      },
      empresaId: p.empresa_id,
      userId,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;

    const { data: res, error: rpcErr } = await service.rpc('qa145_criar_consignado_com_margem', {
      p_empresa_id: p.empresa_id,
      p_colaborador_id: p.colaborador_id,
      p_instituicao_financeira: p.instituicao_financeira,
      p_valor_parcela: Number(parcelaCentavos) / 100,
      p_numero_parcelas: p.prazo_meses,
      p_taxa_juros: p.taxa_juros_mensal,
      p_valor_total: Number(valorTotalCentavos) / 100,
      p_percentual_margem: MARGEM_CONSIGNAVEL_PCT,
      p_observacoes: p.observacoes ?? null,
    });
    // Toda saída depois do `begin` libera a chave: sem isto ela ficaria
    // `in_progress` e o usuário não conseguiria repetir a operação nem depois
    // de corrigir o que estava errado.
    if (rpcErr) {
      await failIdempotency(service, idem.id);
      throw rpcErr;
    }

    const retorno = (res ?? {}) as {
      ok?: boolean; codigo?: string; id?: string | null;
      margem_centavos?: number; comprometido_centavos?: number;
    };
    if (retorno.codigo === 'COLABORADOR_NAO_ENCONTRADO') {
      await failIdempotency(service, idem.id);
      return createErrorResponse('Colaborador não encontrado', 404, 'NOT_FOUND');
    }
    if (retorno.codigo === 'MARGIN_EXCEEDED') {
      await failIdempotency(service, idem.id);
      return createErrorResponse(
        `Parcela excede a margem consignável de ${MARGEM_CONSIGNAVEL_PCT}% do salário`,
        422, 'MARGIN_EXCEEDED',
      );
    }
    if (!retorno.ok || !retorno.id) {
      await failIdempotency(service, idem.id);
      throw new Error('Falha ao registrar empréstimo');
    }
    const emp = { id: retorno.id };

    await mustWrite('auditoria:CONSIGNADO_CONTRATADO', service.from('auditoria').insert({
      acao: 'CONSIGNADO_CONTRATADO',
      entidade: 'emprestimos_consignados',
      entidade_id: emp.id,
      empresa_id: p.empresa_id,
      usuario_id: userId,
      dados_novos: {
        colaborador_id: p.colaborador_id,
        convenio_id: p.convenio_id ?? null,
        principal_centavos: p.valor_principal_centavos,
        parcela_centavos: Number(parcelaCentavos),
        prazo_meses: p.prazo_meses,
        taxa_mensal: p.taxa_juros_mensal,
        valor_total_centavos: Number(valorTotalCentavos),
        margem_maxima_centavos: retorno.margem_centavos ?? null,
        margem_consumida_centavos: retorno.comprometido_centavos ?? null,
      },
    }));

    const responseBody = {
      success: true,
      id: emp.id,
      parcela_centavos: Number(parcelaCentavos),
      valor_total_centavos: Number(valorTotalCentavos),
    };
    // Guardado DEPOIS da auditoria bloqueante: o replay só reapresenta uma
    // operação que terminou inteira.
    await completeIdempotency(service, idem.id, 201, responseBody);
    return new Response(JSON.stringify(responseBody), { status: 201, headers: noStore });
  } catch (err) {
    await captureException(err, { function: 'emprestimo-consignado' });
    return createErrorResponse(
      'Erro ao registrar empréstimo consignado', 500, 'INTERNAL_ERROR',
    );
  }
});