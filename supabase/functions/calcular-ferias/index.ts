// Onda 32 — Hardening de cálculo de férias
// - JWT obrigatório + CSRF fail-closed
// - Zod strict: dias_ferias 1-30, dias_abono 0-10 (art. 143 CLT), salario > 0
// - Tenant scope quando colaborador_id informado
// - round2 com Number.EPSILON para eliminar drift
// - Auditoria não-bloqueante, aguardada e reportada (auditoria_registrada)
// - Erros genéricos, sem vazar stack

import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh } from '../_shared/authz.ts';
import { captureException } from '../_shared/sentry.ts';
import { tryWrite } from '../_shared/db-write.ts';
import { calcularINSS } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
<<<<<<< HEAD
import { conferirTabelas, divisorSemDia, lerDivisores } from '../_shared/tabelasLegais.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
||||||| 451674af61
=======
import { conferirTabelas, divisorSemDia, dobraForaDoInss, lerDivisores } from '../_shared/tabelasLegais.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
>>>>>>> origin/claude/feat-lote3-261229-1055
import { somaCents } from '../_shared/money.ts';
import { COLUNAS_HORAS, type DiaDoPonto } from '../_shared/horasDoPonto.ts';
import { mediaHorasFerias, mesesSemPonto } from '../_shared/mediaHorasFerias.ts';
import { CHAVE_NOTURNO, percentualNoturno } from '../_shared/percentualNoturno.ts';

const noStore = { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

const horas = (teto: number) => z.number().min(0).max(teto);
const dataBr = (iso: string): string => iso.slice(0, 10).split('-').reverse().join('/');

const BodySchema = z.object({
  salario_base: z.number().positive().max(1_000_000),
  dias_ferias: z.number().int().min(1).max(30).default(30),
  dias_abono: z.number().int().min(0).max(10).default(0), // Art. 143 CLT
  // Ausente com colaborador_id: conta os dependentes de IRRF do cadastro.
  dependentes_irrf: z.number().int().min(0).max(30).optional(),
  // Competência 'YYYY-MM' das férias — seleciona a tabela INSS do ano.
  // Opcional: simulações sem competência usam o mês corrente.
  competencia: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
  colaborador_id: z.string().uuid().optional(),
  empresa_id: z.string().uuid().optional(),
  // Quando informado, o resultado é persistido na solicitação de férias
  // (antes o cálculo ia só para audit_log e a tela guardava nada — §6.2).
  ferias_id: z.string().uuid().optional(),
  // Etapa 128: quando a tela informa o periodo, ele manda (ela prioriza o mais
  // antigo com saldo, que justamente e o vencido).
  periodo_aquisitivo_id: z.string().uuid().optional(),
  // Soma das horas dos meses do período sem ponto, informada pelo RH. Zero é resposta.
  horas_sem_ponto: z.object({ he50: horas(1000), he100: horas(1000), noturno: horas(2500) }).strict().optional(),
}).refine((d) => d.dias_ferias + d.dias_abono <= 30, {
  message: 'Soma de férias + abono não pode exceder 30 dias',
  path: ['dias_abono'],
});

// Handler exportado para teste de contrato (etapa 275); servidor só no entrypoint.
export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: claims, error: claimsErr } = await userClient.auth.getUser();
    if (claimsErr || !claims?.user?.id) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
    }
    const userId = claims.user.id;

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;

    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const { salario_base, dias_abono, colaborador_id, empresa_id, competencia, ferias_id, periodo_aquisitivo_id } = parsed.data;
    let { dias_ferias } = parsed.data;
    let dependentes_irrf = parsed.data.dependentes_irrf ?? 0;

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `calc-ferias:${userId}`, limit: 30, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Tenant scope
    let empresaIdFinal = empresa_id;
    let jornadaDoCadastro: number | string | null = null;
    if (colaborador_id) {
      const { data: colab, error: colabErr } = await admin
        .from('colaboradores')
        .select('empresa_id, status, jornada_horas_mensais')
        .eq('id', colaborador_id)
        .maybeSingle();
      if (colabErr) throw colabErr;
      if (!colab) return createErrorResponse('Colaborador não encontrado', 404, 'NOT_FOUND');
      // Etapa 138: colaborador desligado não tem férias calculáveis — o
      // vínculo já acabou.
      if (colab.status === 'desligado') {
        return createErrorResponse(
          'Colaborador desligado: não é possível calcular férias para ele.',
          409,
          'COLABORADOR_DESLIGADO',
          undefined,
          req,
        );
      }
      empresaIdFinal = colab.empresa_id;
      jornadaDoCadastro = colab.jornada_horas_mensais;
    }
    if (empresaIdFinal) {
    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      const authz = await requireRh(admin, userId, empresaIdFinal, req);
      if (authz.denied) return authz.denied;
    }
    }

    // Competência das férias define a tabela INSS; sem ela, usa o mês corrente
    // (o cálculo é sempre para um gozo próximo, nunca histórico).
    const inssRef = competencia ?? new Date().toISOString().slice(0, 7);
    const tabelasProvisorias = conferirTabelas(inssRef, ['INSS', 'IRRF']);

    // ==== Art. 130 CLT + médias de variáveis (só com colaborador) ====
    // dias_direito do período aquisitivo vigente limita os dias de férias
    // (redução automática por faltas injustificadas). Médias: HE apuradas
    // no período aquisitivo (registros_ponto) valorizadas à hora do salário.
    let diasDireito: number | null = null;
    let faltasPeriodo = 0;
    let mediaVariaveis = 0;
    let mesesForaDoPonto = 0;
    let diasSemAprovar = 0;
    // Etapa 128 do QA (RN-22): a dobra do art. 137 é decidida pelo banco em
    // `periodos_aquisitivos.em_dobra` — aqui só se lê a flag, nunca se recalcula a data.
    let emDobra = false;
    if (colaborador_id) {
      // O periodo informado pela tela manda: ela prioriza o mais antigo com saldo,
      // que e o vencido (o unico que gera dobra). Ler sempre o "mais recente"
      // devolvia em_dobra = false justamente no caso em que a dobra e devida,
      // porque o periodo aberto no ano corrente nunca esta vencido.
      const periodoQuery = admin
        .from('periodos_aquisitivos')
        .select('dias_direito, faltas_periodo, data_inicio, data_fim, em_dobra');
      const { data: pa, error: paErr } = periodo_aquisitivo_id
        ? await periodoQuery
            .eq('id', periodo_aquisitivo_id)
            .eq('colaborador_id', colaborador_id)
            .maybeSingle()
        : await periodoQuery
            .eq('colaborador_id', colaborador_id)
            .order('data_inicio', { ascending: false })
            .limit(1)
            .maybeSingle();
      // Calado, o recibo sairia sem a dobra e sem a média, e a aprovação seguiria.
      if (paErr) throw paErr;
      if (!pa && ferias_id) {
        return createErrorResponse(
          'Recibo não calculado: período aquisitivo não encontrado para este colaborador.',
          422,
          'PERIODO_NAO_ENCONTRADO',
          undefined,
          req,
        );
      }
      if (pa) {
        diasDireito = Number((pa as Record<string, unknown>).dias_direito) || null;
        faltasPeriodo = Number((pa as Record<string, unknown>).faltas_periodo) || 0;
        emDobra = (pa as Record<string, unknown>).em_dobra === true;
        if (diasDireito !== null && diasDireito < dias_ferias) dias_ferias = Math.max(0, diasDireito);
        // Média de horas extras e noturno do período aquisitivo, só do ponto aprovado, como na folha.
        const inicio = (pa as Record<string, unknown>).data_inicio as string;
        const fim = (pa as Record<string, unknown>).data_fim as string;
        const { data: regs, error: regsErr } = await admin
          .from('registros_ponto')
          .select(`data, aprovado, ${COLUNAS_HORAS}`)
          .eq('colaborador_id', colaborador_id)
<<<<<<< HEAD
          .gte('data', (pa as Record<string, unknown>).data_inicio as string)
          .lte('data', (pa as Record<string, unknown>).data_fim as string);
        const rows = (regs ?? []) as { horas_extras_50: number | null; horas_extras_100: number | null; horas_noturnas: number | null }[];
        if (rows.length > 0) {
          const { data: divisores, error: divisoresErr } = await admin
            .from('parametros_fiscais')
            .select('vigencia_inicio, valor_fixo')
            .eq('tipo', 'divisor_hora')
            .eq('ativo', true);
          if (divisoresErr) throw divisoresErr;
          const valorHora = salario_base / divisorSemDia(inssRef, jornadaDoCadastro, lerDivisores(divisores));
          const meses = Math.max(1, Math.ceil(rows.length / 30));
          const soma = rows.reduce(
            (acc, r) =>
              acc +
              (Number(r.horas_extras_50) || 0) * 1.5 +
              (Number(r.horas_extras_100) || 0) * 2 +
              (Number(r.horas_noturnas) || 0) * 0.2,
            0,
||||||| 451674af61
          .gte('data', (pa as Record<string, unknown>).data_inicio as string)
          .lte('data', (pa as Record<string, unknown>).data_fim as string);
        const rows = (regs ?? []) as { horas_extras_50: number | null; horas_extras_100: number | null; horas_noturnas: number | null }[];
        if (rows.length > 0) {
          const valorHora = salario_base / 220; // divisor mensal CLT
          const meses = Math.max(1, Math.ceil(rows.length / 30));
          const soma = rows.reduce(
            (acc, r) =>
              acc +
              (Number(r.horas_extras_50) || 0) * 1.5 +
              (Number(r.horas_extras_100) || 0) * 2 +
              (Number(r.horas_noturnas) || 0) * 0.2,
            0,
=======
          .gte('data', inicio)
          .lte('data', fim);
        if (regsErr) throw regsErr;
        const hoje = new Date().toISOString().slice(0, 10);
        const todos = (regs ?? []) as unknown as Array<DiaDoPonto & { data: string; aprovado: boolean | null }>;
        const dias = todos.filter((d) => d.aprovado === true);
        diasSemAprovar = todos.length - dias.length;
        const vazios = mesesSemPonto({ inicio, fim, hoje, datas: todos.map((d) => d.data) });
        mesesForaDoPonto = vazios.meses;
        const semPonto = mesesForaDoPonto > 0 ? parsed.data.horas_sem_ponto : undefined;
        if (mesesForaDoPonto > 0 && ferias_id && !semPonto) {
          // Dividir por 12 sem esses meses pagaria a menos, calado.
          const quais = vazios.trechos.map((t) => `de ${dataBr(t.de)} a ${dataBr(t.ate)}`).join(' e ');
          const pendentes = diasSemAprovar > 0 ? ` Há também ${diasSemAprovar} dia(s) de ponto sem aprovação, fora da média.` : '';
          return createErrorResponse(
            `Não há ponto desta pessoa em ${mesesForaDoPonto} mês(es) do período das férias: ${quais}.${pendentes}`,
            422,
            'PONTO_INCOMPLETO',
            undefined,
            req,
>>>>>>> origin/claude/feat-lote3-261229-1055
          );
        }
        if (semPonto && ferias_id) {
          // Hora digitada muda o valor pago: sem o registro de quem informou, não calcula.
          const { error: registroErr } = await admin.from('audit_log').insert({
            tabela: 'ferias',
            registro_id: ferias_id,
            acao: 'FERIAS_CALC',
            user_id: userId,
            dados_novos: {
              evento: 'horas_sem_ponto',
              empresa_id: empresaIdFinal ?? null,
              meses: mesesForaDoPonto,
              trechos: vazios.trechos,
              ...semPonto,
            },
          });
          if (registroErr) throw registroErr;
        }
        if (dias.length > 0 || semPonto) {
          const { data: divisores, error: divisoresErr } = await admin
            .from('parametros_fiscais')
            .select('vigencia_inicio, valor_fixo')
            .eq('tipo', 'divisor_hora')
            .eq('ativo', true);
          if (divisoresErr) throw divisoresErr;
          const { data: cfgNoturno, error: noturnoErr } = await admin
            .from('configuracoes')
            .select('valor')
            .eq('chave', CHAVE_NOTURNO)
            .maybeSingle();
          if (noturnoErr) throw noturnoErr;
          mediaVariaveis = mediaHorasFerias({
            dias,
            valorHora: salario_base / divisorSemDia(inssRef, jornadaDoCadastro, lerDivisores(divisores)),
            percentualNoturno: percentualNoturno(cfgNoturno?.valor),
            inicio,
            fim,
            hoje,
            semPonto,
          });
        }
      }
      if (parsed.data.dependentes_irrf === undefined) {
        const { count, error: depsErr } = await admin
          .from('dependentes')
          .select('id', { count: 'exact', head: true })
          .eq('colaborador_id', colaborador_id)
          .eq('para_irrf', true);
        if (depsErr) throw depsErr;
        dependentes_irrf = count ?? 0;
      }
    }

    // ==== Cálculo ====
    const baseRemuneracao = salario_base + mediaVariaveis;
    const vd = baseRemuneracao / 30;
    // Etapa 115 do QA: mesma ordem do front (src/calculators/beneficios.ts);
    // cada verba arredonda uma vez em centavos e a soma é feita nos centavos.
    const vf = round2(vd * dias_ferias);
    const tc = round2(vf / 3);
    const va = round2(vd * dias_abono);
    const ta = round2(va / 3);
    // Etapa 128 do QA (RN-22): período em dobra paga o dobro de férias + 1/3.
    // O abono (art. 143) não entra na dobra.
    const dobraFerias = emDobra ? vf : 0;
    const dobraTerco = emDobra ? tc : 0;
    const bruto = somaCents([vf, tc, va, ta, dobraFerias, dobraTerco]);

    // INSS/IRRF incidem sobre férias + 1/3, NÃO sobre abono pecuniário (art. 7º § único Lei 8.212)
    // Com a dobra, a base tributável é o valor dobrado.
    const baseTributavel = round2(vf + tc + dobraFerias + dobraTerco);
<<<<<<< HEAD
    const inss = calcularINSS(baseTributavel, inssRef);
    const irrf = calcIRRF(baseTributavel, dependentes_irrf, inssRef);
||||||| 451674af61
    // Competência das férias define a tabela INSS; sem ela, usa o mês corrente
    // (o cálculo é sempre para um gozo próximo, nunca histórico).
    const inssRef = competencia ?? new Date().toISOString().slice(0, 7);
    const inss = calcularINSS(baseTributavel, inssRef);
    const irrf = calcIRRF(baseTributavel, dependentes_irrf, inssRef);
=======
    const semDobra = dobraForaDoInss() && emDobra;
    const inss = calcularINSS(semDobra ? round2(vf + tc) : baseTributavel, inssRef);
    const irrf = calcIRRF(baseTributavel, dependentes_irrf, inssRef, 0, semDobra ? inss : undefined);
>>>>>>> origin/claude/feat-lote3-261229-1055
    const liquido = round2(bruto - inss - irrf);

    // Persistência: quando ferias_id vem, o cálculo fica gravado na
    // solicitação (escopo empresa+colaborador já validados acima).
    if (ferias_id && colaborador_id && empresaIdFinal) {
      const { error: upErr } = await admin
        .from('ferias')
        .update({
          // Etapa 128: a linha `ferias` guarda o valor pago (com a dobra quando
          // o período está vencido); o detalhamento da dobra vai na resposta.
          valor_ferias: round2(vf + dobraFerias),
          valor_terco: round2(tc + dobraTerco),
          valor_abono: va,
          valor_terco_abono: ta,
          valor_total: bruto,
          descontos_inss: inss,
          descontos_irrf: irrf,
          valor_liquido: liquido,
        })
        .eq('id', ferias_id)
        .eq('colaborador_id', colaborador_id)
        .eq('empresa_id', empresaIdFinal);
      if (upErr) throw upErr;
    }

    // Auditoria não-bloqueante, mas AGUARDADA (Etapa 197 / ER-14): promessa solta
    // podia ser cortada no encerramento do isolate e o cálculo não deixava rastro.
    const auditoria = await tryWrite('audit_log:FERIAS_CALC', admin.from('audit_log').insert({
      tabela: 'ferias',
      registro_id: colaborador_id ?? crypto.randomUUID(),
      acao: 'FERIAS_CALC',
      user_id: userId,
      dados_novos: {
        empresa_id: empresaIdFinal ?? null,
        dias_ferias, dias_abono, dependentes_irrf,
        em_dobra: emDobra, dobra_ferias: dobraFerias, dobra_terco: dobraTerco,
        bruto, inss, irrf, liquido,
      },
    }));
    if (!auditoria.ok) {
      try { captureException(new Error(auditoria.error ?? 'auditoria FERIAS_CALC falhou'), { fn: 'calcular-ferias', colaborador_id }); } catch { /* noop */ }
    }

    return new Response(
      JSON.stringify({
        success: true,
        colaborador_id: colaborador_id ?? null,
        dias_ferias, dias_abono,
        valor_ferias: vf,
        terco_constitucional: tc,
        valor_abono: va,
        terco_abono: ta,
        bruto,
        base_tributavel: baseTributavel,
        inss, irrf, liquido,
        media_variaveis: mediaVariaveis,
        meses_sem_ponto: mesesForaDoPonto,
        dias_sem_aprovar: diasSemAprovar,
        dias_direito: diasDireito,
        faltas_periodo: faltasPeriodo,
        em_dobra: emDobra,
        dobra_ferias: dobraFerias,
        dobra_terco: dobraTerco,
        ...(tabelasProvisorias.length > 0 ? { tabelas_provisorias: tabelasProvisorias } : {}),
        persistido: Boolean(ferias_id),
        auditoria_registrada: auditoria.ok,
      }),
      { status: 200, headers: noStore },
    );
  } catch (err) {
    const semTabela = respostaTabelaAusente(err, req);
    if (semTabela) return semTabela;
    try { captureException(err, { fn: 'calcular-ferias' }); } catch { /* noop */ }
    return createErrorResponse('Erro interno no cálculo de férias', 500, 'INTERNAL_SERVER_ERROR');
  }
}

if (import.meta.main) Deno.serve(handler);
