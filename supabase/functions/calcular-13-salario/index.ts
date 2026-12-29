// Onda 33 — Hardening de cálculo de 13º Salário:
// • JWT + CSRF fail-closed + tenant scope
// • Zod strict + cap salarial (R$ 1M)
// • BigInt centavos (zero drift)
// • Avos proporcionais (admissão + afastamentos > 15 dias)
// • Idempotency-Key (10min por competencia+colaborador+parcela)
// • Auditoria bloqueante com hash SHA-256
// • no-store em todas respostas
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { dividirHalfUp } from '../_shared/bigint-arredondamento.ts';
import { avos13DoAno } from './avos.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { captureException } from '../_shared/sentry.ts';
import { corsHeaders, parseJsonBody, createValidationErrorResponse } from '../_shared/contract.ts';
import { calcularINSSCents } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
import { conferirTabelas } from '../_shared/tabelasLegais.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';

const MAX_SALARIO_CENTS = 100_000_000n; // R$ 1.000.000,00

const BodySchema = z.object({
  colaborador_id: z.string().uuid(),
  empresa_id: z.string().uuid(),
  competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'YYYY-MM'),
  parcela: z.enum(['1', '2', 'integral']),
  salario_base: z.number().positive().max(1_000_000),
  media_variaveis: z.number().min(0).max(1_000_000).optional().default(0),
  data_admissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dias_afastamento_ano: z.number().int().min(0).max(365).optional().default(0),
  // folha-paga-0020: afastamento mes a mes e data de desligamento (quem sai no
  // meio do ano perde os avos seguintes; o mes da saida segue a regra dos 15 dias).
  dias_afastamento_por_mes: z.record(z.string(), z.number().int().min(0).max(31)).optional(),
  data_desligamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dependentes_irrf: z.number().int().min(0).max(30).optional().default(0),
  pensao_alimenticia: z.number().min(0).max(1_000_000).optional().default(0),
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ---- Cálculos em BigInt centavos ----
function reaisToCents(v: number): bigint {
  return BigInt(Math.round(v * 100));
}
function centsToReais(c: bigint): number {
  return Number(c) / 100;
}

// IRRF da tabela vigente na competência (inclui a redução da Lei 15.270/2025), em centavos
function calcularIRRFCents(brutoCents: bigint, dependentes: number, competencia: string): bigint {
  return reaisToCents(calcIRRF(centsToReais(brutoCents), dependentes, competencia));
}

// Etapa 110 do QA: avos do 13º proporcional do ano de admissão. A fração conta
// com 15 dias ou mais TRABALHADOS no mês (Lei 4.090/62, art. 1º §2º) — não
// "admitido até o dia 15": admissão em 16/01 tem 16 dias em janeiro e conta o
// mês inteiro, enquanto 17/02 (fevereiro, 28 dias) tem 12 dias e não conta.
// Fonte da regra: supabase/functions/calcular-rescisao/motor.ts:calcularAvos.
export function avos13Proporcional(ano: number, mes: number, dia: number): number {
  const ultimoDiaMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const diasTrabalhados = ultimoDiaMes - dia + 1;
  return 12 - mes + (diasTrabalhados >= 15 ? 1 : 0);
}

async function sha256Hex(s: string): Promise<string> {
  const buf = new TextEncoder().encode(s);
  const hash = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ success: false, error: 'Method not allowed' }, 405);

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ success: false, error: 'Autenticação obrigatória', code: 'UNAUTHORIZED' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user?.id) {
      return json({ success: false, error: 'Sessão inválida', code: 'UNAUTHORIZED' }, 401);
    }
    const userId = userData.user.id;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const d = parsed.data;

    // Tenant scope
    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      const authz = await requireRh(supabase, userId, d.empresa_id, req);
      if (authz.denied) return authz.denied;
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(supabase, { key: `calc-13:${userId}`, limit: 30, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Idempotência (janela 10min por competencia+colaborador+parcela)
    const idemKey = req.headers.get('idempotency-key') ?? '';
    const idemComposite = `13sal:${d.empresa_id}:${d.colaborador_id}:${d.competencia}:${d.parcela}:${idemKey}`;
    const idemHash = await sha256Hex(idemComposite);
    if (idemKey) {
      const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: prev } = await supabase
        .from('audit_log')
        .select('dados_novos, created_at')
        .eq('tabela', 'calculo_13_salario')
        .eq('registro_id', idemHash)
        .gte('created_at', since)
        .limit(1)
        .maybeSingle();
      if (prev?.dados_novos) {
        return json({ success: true, replay: true, resultado: prev.dados_novos });
      }
    }

    // Avos proporcionais
    const [anoRef] = d.competencia.split('-').map(Number);
    const adm = new Date(d.data_admissao + 'T00:00:00Z');
    const anoAdm = adm.getUTCFullYear();
    const mesAdm = adm.getUTCMonth() + 1;
    const diaAdm = adm.getUTCDate();

    let avos = 12;
    if (anoAdm > anoRef) {
      return json({ success: false, error: 'Admissão posterior ao ano de referência', code: 'INVALID_PERIOD' }, 422);
    }
    if (anoAdm === anoRef) {
      avos = avos13Proporcional(anoAdm, mesAdm, diaAdm);
    }
    // folha-paga-0020: avos mes a mes, com afastamento por mes e mes de saida.
    // O caminho antigo (floor(dias/15) no ano inteiro) errava para baixo quando
    // o afastamento se espalhava por meses diferentes.
    const desligamento = d.data_desligamento ? new Date(d.data_desligamento + 'T00:00:00Z') : null;
    if (d.dias_afastamento_por_mes || desligamento) {
      const afastPorMes: Record<number, number> = {};
      for (const [mes, dias] of Object.entries(d.dias_afastamento_por_mes ?? {})) {
        const n = Number(mes);
        if (Number.isFinite(n) && n >= 1 && n <= 12) afastPorMes[n] = dias;
      }
      avos = avos13DoAno({
        ano: anoRef,
        inicio: { ano: anoAdm, mes: mesAdm, dia: diaAdm },
        desligamento:
          desligamento && desligamento.getUTCFullYear() === anoRef
            ? {
                ano: desligamento.getUTCFullYear(),
                mes: desligamento.getUTCMonth() + 1,
                dia: desligamento.getUTCDate(),
              }
            : null,
        diasAfastamentoPorMes: afastPorMes,
      }).avos;
    } else {
      // Sem detalhe mensal: o total de dias vira meses inteiros de 15 dias
      // (pior caso do trabalhador, nunca aumenta avos).
      avos = Math.max(0, avos - Math.floor(d.dias_afastamento_ano / 15));
    }

    if (avos === 0) {
      return json({ success: true, resultado: { avos: 0, valor_bruto: 0, valor_parcela: 0, liquido: 0, motivo: 'sem_avos' } });
    }

    // Base bruta (13º proporcional integral)
    const salarioMedioCents = reaisToCents(d.salario_base) + reaisToCents(d.media_variaveis);
    if (salarioMedioCents > MAX_SALARIO_CENTS) {
      return json({ success: false, error: 'Salário excede limite operacional', code: 'PAYLOAD_TOO_LARGE' }, 413);
    }
    // Item folha-paga-0307: bruto e parcelas em half-up (o truncamento nativo
    // tirava centavos do trabalhador e do total da folha).
    const brutoIntegralCents = dividirHalfUp(salarioMedioCents * BigInt(avos), 12n);

    // Parcelas
    let valorParcelaCents = 0n;
    let inssCents = 0n;
    let irrfCents = 0n;
    let adiantamento1Cents = 0n;
    let dataLimite: string;

    if (d.parcela === '1') {
      valorParcelaCents = dividirHalfUp(brutoIntegralCents, 2n);
      dataLimite = `${anoRef}-11-30`;
    } else if (d.parcela === '2') {
      adiantamento1Cents = dividirHalfUp(brutoIntegralCents, 2n);
      inssCents = calcularINSSCents(brutoIntegralCents, d.competencia);
      irrfCents = calcularIRRFCents(brutoIntegralCents, d.dependentes_irrf, d.competencia);
      valorParcelaCents = brutoIntegralCents - adiantamento1Cents;
      dataLimite = `${anoRef}-12-20`;
    } else {
      // integral: única tributação (rescisão etc.)
      inssCents = calcularINSSCents(brutoIntegralCents, d.competencia);
      irrfCents = calcularIRRFCents(brutoIntegralCents, d.dependentes_irrf, d.competencia);
      valorParcelaCents = brutoIntegralCents;
      dataLimite = `${anoRef}-12-20`;
    }

    const pensaoCents = reaisToCents(d.pensao_alimenticia);
    const totalDescontosCents = inssCents + irrfCents + pensaoCents;
    const liquidoCents = valorParcelaCents - totalDescontosCents;

    // A 1ª parcela não tem desconto: só a quitação depende da tabela de INSS/IRRF.
    const tabelasProvisorias = d.parcela === '1' ? [] : conferirTabelas(d.competencia, ['INSS', 'IRRF']);
    const resultado = {
      colaborador_id: d.colaborador_id,
      empresa_id: d.empresa_id,
      competencia: d.competencia,
      parcela: d.parcela,
      avos,
      proventos: {
        salario_base: d.salario_base,
        media_variaveis: d.media_variaveis,
        valor_bruto_integral: centsToReais(brutoIntegralCents),
        valor_parcela: centsToReais(valorParcelaCents),
      },
      descontos: {
        inss: centsToReais(inssCents),
        irrf: centsToReais(irrfCents),
        pensao_alimenticia: centsToReais(pensaoCents),
        adiantamento_1_parcela: centsToReais(adiantamento1Cents),
        total: centsToReais(totalDescontosCents),
      },
      liquido: centsToReais(liquidoCents),
      data_limite_pagamento: dataLimite,
      calculado_em: new Date().toISOString(),
      ...(tabelasProvisorias.length > 0 ? { tabelas_provisorias: tabelasProvisorias } : {}),
    };

    const hash = await sha256Hex(JSON.stringify(resultado));

    // Auditoria bloqueante (não-repúdio)
    const { error: auditErr } = await supabase.from('audit_log').insert({
      tabela: 'calculo_13_salario',
      registro_id: idemKey ? idemHash : crypto.randomUUID(),
      acao: 'DECIMO_CALC',
      user_id: userId,
      dados_novos: { ...resultado, hash_sha256: hash },
    });
    if (auditErr) throw auditErr;

    return json({ success: true, resultado, hash_sha256: hash });
  } catch (error: unknown) {
    const semTabela = respostaTabelaAusente(error, req);
    if (semTabela) return semTabela;
    try { captureException(error, { fn: 'calcular-13-salario' }); } catch { /* noop */ }
    return json({ success: false, error: 'Erro interno ao calcular 13º salário', code: 'INTERNAL_SERVER_ERROR' }, 500);
  }
});
