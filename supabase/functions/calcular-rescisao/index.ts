// Onda 26 — Hardening crítico do motor de rescisão:
// • JWT obrigatório + CSRF fail-closed (req.clone)
// • Validação Zod estrita de payload (datas, tipos, ranges)
// • Precisão financeira via round2 (Number.EPSILON) — elimina drift
// • Base de cálculo de aviso indenizado integra 13º/INSS conforme CLT/Súmula 305
// • Colaborador (opcional) valida tenant scope antes de qualquer cálculo
// • Erros genéricos — não vazam stack/PII; captureException server-side
// • Auditoria RESCISAO_CALC em audit_log
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
import { captureException } from '../_shared/sentry.ts';
import { tryWrite } from '../_shared/db-write.ts';
import { corsHeaders, parseJsonBody, enforceOrigin, handlePreflight, createValidationErrorResponse, createFieldErrorResponse } from '../_shared/contract.ts';
import { calcularRescisaoMotor, calcularAvos, normalizarTipoRescisao } from './motor.ts';

const BodySchema = z.object({
  salario_base: z.number().positive().max(1_000_000),
  data_admissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  data_desligamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  // 'com_justa_causa' aceito por compat retroativa e normalizado para
  // 'justa_causa'; 'acordo'/'fim_contrato' são os valores do enum
  // tipo_desligamento do banco, normalizados pelo motor (motor.ts).
  tipo_rescisao: z.enum(['sem_justa_causa', 'com_justa_causa', 'justa_causa', 'culpa_reciproca', 'pedido_demissao', 'acordo_mutuo', 'acordo', 'termino_contrato', 'fim_contrato', 'falecimento']).default('sem_justa_causa'),
  aviso_previo: z.enum(['trabalhado', 'indenizado']).default('indenizado'),
  saldo_fgts: z.number().nonnegative().max(10_000_000).default(0),
  // A UI envia 0/1 (não um boolean literal) — z.coerce tolera ambos.
  ferias_vencidas: z.coerce.boolean().default(false),
  dependentes_irrf: z.number().int().nonnegative().max(20).default(0),
  // Pedido de demissão: dias de aviso não cumpridos (art. 487 §2º CLT).
  dias_aviso_nao_cumpridos: z.number().int().min(0).max(30).optional(),
  // Contrato a prazo/experiência: data prevista de fim e iniciativa da
  // antecipação (arts. 479/480 CLT).
  data_fim_contrato: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  termino_iniciativa: z.enum(['empregador', 'empregado', 'natural']).optional(),
  // Data do pagamento das verbas — atraso >10 dias corridos gera multa (art. 477 §8º).
  data_pagamento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  // Art. 480 CLT: perdas reais apuradas do empregador (teto = art. 479).
  indenizacao_art_480_prejuizo: z.number().nonnegative().max(10_000_000).optional(),
  // Obrigatório: sem saber o que já foi pago, a rescisão pagaria o 13º de novo.
  decimo_terceiro_pago: z.object({
    primeira: z.number().nonnegative().max(1_000_000),
    segunda: z.number().nonnegative().max(1_000_000),
  }),
  colaborador_id: z.string().uuid().optional(),
  empresa_id: z.string().uuid().optional(),
}).refine(
  // Antecipação de contrato a prazo exige a data prevista de fim;
  // 'natural' (fim no prazo) dispensa — mesmo critério dos motores.
  (b) => {
    const t = normalizarTipoRescisao(b.tipo_rescisao);
    const ini = b.termino_iniciativa ?? 'empregador';
    return t !== 'termino_contrato' || ini === 'natural' || !!b.data_fim_contrato;
  },
  { message: 'data_fim_contrato é obrigatória para antecipação de contrato a prazo (arts. 479/480)', path: ['data_fim_contrato'] }
);

Deno.serve(async (req) => {
  const __pf = handlePreflight(req); if (__pf) return __pf;
  const __og = enforceOrigin(req); if (__og) return __og;try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return json({ error: 'Autenticação obrigatória', code: 'UNAUTHORIZED' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: 'Sessão inválida', code: 'UNAUTHORIZED' }, 401);
    const aal = requireAal2(req); if (!aal.ok) return aal.response!;
    const userId = userData.user.id;

    const { body: parsedBody, errorResponse: payloadErr } = await parseJsonBody(req);
    if (payloadErr) return payloadErr;
    const raw = parsedBody;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const {
      salario_base, data_admissao, data_desligamento, tipo_rescisao, aviso_previo,
      saldo_fgts, ferias_vencidas, dependentes_irrf, dias_aviso_nao_cumpridos,
      data_fim_contrato, termino_iniciativa, data_pagamento, indenizacao_art_480_prejuizo,
      decimo_terceiro_pago, colaborador_id, empresa_id,
    } = parsed.data;

    // Sanity de datas — força interpretação local (sem timezone) para evitar
    // off-by-one em ambientes UTC (e.g. 2024-03-01 → 2024-02-29 em UTC-3).
    const adm = new Date(data_admissao + 'T00:00:00');
    const desl = new Date(data_desligamento + 'T00:00:00');
    if (isNaN(adm.getTime()) || isNaN(desl.getTime())) {
      return createFieldErrorResponse(isNaN(adm.getTime()) ? 'data_admissao' : 'data_desligamento', 'Data inválida', req);
    }
    if (desl <= adm) {
      return createFieldErrorResponse('data_desligamento', 'Desligamento deve ser posterior à admissão', req);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `calc-rescisao:${userId}`, limit: 30, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Tenant scope opcional (apenas se veio empresa_id/colaborador_id).
    // O lookup do colaborador NÃO pode distinguir "não encontrado" de
    // "outra empresa": um caller autenticado poderia sondar IDs entre
    // tenants. Not-found responde o mesmo 403 genérico do requireRh.
    let empresaIdFinal = empresa_id;
    if (colaborador_id) {
      const { data: colab } = await admin
        .from('colaboradores')
        .select('empresa_id')
        .eq('id', colaborador_id)
        .maybeSingle();
      if (colab) empresaIdFinal = colab.empresa_id;
      else if (!empresaIdFinal) return json({ error: 'Sem permissão para este recurso', code: 'FORBIDDEN' }, 403);
    }
    if (empresaIdFinal) {
      // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
      // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
      // o admin global. Qualquer colaborador autenticado passava.
      const authz = await requireRh(admin, userId, empresaIdFinal, req);
      if (authz.denied) return authz.denied;
    }


    // ==== Cálculo ====
    // Motor espelhado em ./motor.ts (porte do motor único
    // src/utils/rescisaoCalc.ts::calcularRescisaoCore). Cobre: OJ 82
    // (projeção do aviso indenizado), 12/12 com dedup de férias vencidas,
    // arts. 479/480 (contrato a prazo), desconto de aviso não cumprido
    // (art. 487 §2º), culpa recíproca completa (Súm. 14 TST), multa FGTS
    // fora do líquido (GRRF), multa do art. 477 §8º e informativos de
    // saque FGTS/seguro-desemprego.
    const resultado = calcularRescisaoMotor({
      salarioBase: salario_base,
      dataAdmissao: data_admissao,
      dataDesligamento: data_desligamento,
      tipo: tipo_rescisao,
      avisoTrabalhado: aviso_previo === 'trabalhado',
      feriasVencidas: ferias_vencidas,
      saldoFGTS: saldo_fgts,
      dependentes: dependentes_irrf,
      diasAvisoNaoCumpridos: dias_aviso_nao_cumpridos,
      dataFimContrato: data_fim_contrato,
      terminoIniciativa: termino_iniciativa,
      dataPagamento: data_pagamento,
      indenizacaoArt480Prejuizo: indenizacao_art_480_prejuizo,
      decimoTerceiroPago: decimo_terceiro_pago,
    });

    const {
      totalProventos, totalDescontos, totalLiquido,
    } = resultado;
    const tipo = normalizarTipoRescisao(tipo_rescisao);
    const avosServico = calcularAvos(adm, desl);

    // Auditoria não-bloqueante, mas AGUARDADA (Etapa 197 / ER-14): promessa solta
    // podia ser cortada no encerramento do isolate e o cálculo não deixava rastro.
    const auditoria = await tryWrite('audit_log:RESCISAO_CALC', admin.from('audit_log').insert({
      tabela: 'rescisoes',
      registro_id: colaborador_id ?? crypto.randomUUID(),
      acao: 'RESCISAO_CALC',
      user_id: userId,
      dados_novos: {
        empresa_id: empresaIdFinal ?? null,
        tipo_rescisao: tipo, total_bruto: totalProventos, total_liquido: totalLiquido,
        tempo_servico_meses: avosServico,
      },
    }));
    if (!auditoria.ok) {
      try { captureException(new Error(auditoria.error ?? 'auditoria RESCISAO_CALC falhou'), { fn: 'calcular-rescisao', colaborador_id }); } catch { /* noop */ }
    }

    return json({
      success: true,
      tipo_rescisao,
      tempo_servico_meses: avosServico,
      tempo_servico_anos: Math.floor(avosServico / 12),
      resultado,
      auditoria_registrada: auditoria.ok,
    });
  } catch (error) {
    const semTabela = respostaTabelaAusente(error, req);
    if (semTabela) return semTabela;
    try { captureException(error, { fn: 'calcular-rescisao' }); } catch { /* noop */ }
    return json({ error: 'Erro interno no cálculo de rescisão', code: 'INTERNAL_SERVER_ERROR' }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}