import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';
import { integrityHash } from '../_shared/integrityHash.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { mustWrite } from '../_shared/db-write.ts';
import { acaoBancoHoras, ErroBancoHoras } from './banco-horas.ts';
import { corsHeaders, createErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { ehDataISO } from '../_shared/timestamp.ts';
import { lerTodasAsPaginas } from '../_shared/paginar.ts';
import { apurarDia, fmt, minutosNoturnos, timeToMin } from './logica.ts';
import type { BatidaDia, JornadaDia, ResultadoDia } from './logica.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Fatiamento do modo lote. O laço dias × colaboradores fazia ~5 idas ao banco
// por par; 31 dias × 100 colaboradores = ~15.500 consultas numa invocação só,
// estourando o tempo limite do Deno com a apuração gravada pela metade — sem
// nada indicando onde parou. Agora a função processa no máximo
// FATIA_PADRAO pares e devolve `proximo` para o chamador continuar.
const FATIA_PADRAO = 200;
const FATIA_MAXIMA = 2000;
// Concorrência limitada dentro da fatia: `Promise.all` sem teto esgota o pool
// de conexões (é o defeito tratado na etapa 240).
const CONCORRENCIA = 5;

// Resolve a jornada do colaborador para o dia (em ordem de precedência — os
// horários próprios do colaborador vencem qualquer grade da empresa):
// 0) escala do dia: escalas_trabalho(colaborador_id, data) → turnos
//    (a atribuição explícita para a data é a regra mais específica — antes
//    era gravada pela tela de Turnos e ignorada pelo motor)
// 1) campos próprios do colaborador (horario_entrada/saida/intervalo)
// 2) jornada_semanal do colaborador (assume 6 dias úteis CLT)
// 3) jornadas_horarios do dia da semana — inclusive dia_util=false = folga
//    configurada (trabalhar na folga → tudo vira HE 100%)
// 4) primeira jornada ativa da empresa
// 5) fallback legal 8h + tolerância 10min
const resolverJornada = async (
  supabase: any,
  empresaId: string,
  colab: any,
  diaSemana: number,
  dataRef: string | undefined,
  toleranciaEmpresa: number,
): Promise<JornadaDia> => {
  // Tolerância vem de configuracoes_ponto.tolerancia_minutos (tela de Regras
  // de Ponto). Era 10 fixo: a configuração salva nunca chegava ao cálculo de
  // atraso nem ao gatilho de HE (logica.ts:137/146 — tudo ou nada).
  const tolerancia = toleranciaEmpresa;
  const entradaColab = colab?.horario_entrada ? timeToMin(colab.horario_entrada) : null;
  const saidaColab = colab?.horario_saida ? timeToMin(colab.horario_saida) : null;
  const intervaloColab = Number(colab?.intervalo_minutos) || 0;

  // (0) Escala do dia — escalas_trabalho vincula (colaborador, data) a um
  // turno com horario_inicio/fim/intervalo_minutos. Sem esta consulta a
  // tabela era gravada pela UI e nunca consumida (achado §6.4/#24).
  // Erro propagado como no fetchDia: silenciar viraria "sem escala" e
  // apagaria o turno atribuído.
  if (dataRef && colab?.id) {
    const { data: escala, error: escErr } = await supabase
      .from('escalas_trabalho')
      .select('turno_id, turnos!inner(horario_inicio, horario_fim, intervalo_minutos, ativo)')
      .eq('colaborador_id', colab.id)
      .eq('empresa_id', empresaId)
      .eq('data', dataRef)
      .eq('turnos.ativo', true)
      .order('id')
      .limit(1)
      .maybeSingle();
    if (escErr) throw escErr;
    const turno = (escala as any)?.turnos;
    if (turno?.horario_inicio && turno?.horario_fim) {
      const entradaT = timeToMin(turno.horario_inicio);
      const saidaT = timeToMin(turno.horario_fim);
      let span = saidaT - entradaT;
      if (span <= 0) span += 1440; // turno de escala cruza meia-noite
      const int = Number(turno.intervalo_minutos) || 0;
      const minutos = Math.max(0, span - int);
      if (minutos > 0) {
        return { minutos, entradaEsperada: entradaT, intervaloMin: int, toleranciaMin: tolerancia };
      }
    }
  }
  // Grade do dia em jornadas_horarios — colunas reais: entrada, saida,
  // intervalo_inicio, intervalo_fim (o intervalo é um período, não minutos).
  // Query limitada ao dia (sem paginação) e erro propagado — silenciar erro
  // como "sem grade" apagaria dia útil configurado e mudaria HE/falta.
  // Jornada do colaborador quando vinculada (colaboradores.jornada_id) —
  // folga de jornada ALHEIA não pode virar HE 100% de quem tem escala
  // própria. Sem vínculo, usa as ativas da empresa. Dia útil prevalece
  // sobre folga entre jornadas conflitantes; cada consulta é limit(1) com
  // ordem determinística — a preferência é feita no banco, sem truncamento.
  const fetchDia = async (apenasUteis: boolean) => {
    let q = supabase
      .from('jornadas_horarios')
      .select('entrada, saida, intervalo_inicio, intervalo_fim, dia_util, jornadas!inner(empresa_id, ativa)')
      .eq('dia_semana', diaSemana)
      .eq('jornadas.ativa', true)
      .order('id')
      .limit(1)
      .maybeSingle();
    // colaboradores.jornada_id: existe onde a migration fixup foi aplicada
    // — quando o colaborador a tem, a grade é a DELE (folga de jornada
    // alheia não se aplica); sem o campo, grade por empresa (schema canônico).
    // jornada_id filtra a grade do colaborador, mas o escopo de tenant
    // (empresa_id) é mantido SEMPRE — um vínculo apontando para jornada de
    // outra empresa não pode ler/aplicar grade de outro tenant.
    q = colab?.jornada_id
      ? q.eq('jornada_id', colab.jornada_id).eq('jornadas.empresa_id', empresaId)
      : q.eq('jornadas.empresa_id', empresaId);
    q = apenasUteis ? q.or('dia_util.is.null,dia_util.eq.true') : q.eq('dia_util', false);
    const { data, error } = await q;
    if (error) throw error;
    return data;
  };
  const jh = (await fetchDia(true)) ?? (await fetchDia(false));
  // Folga só por configuração EXPLÍCITA do dia (dia_util=false) — grade
  // parcial sem linha de sábado não é descanso: poderia ser 5x2 ou 6x1.
  // A folga configurada vence TAMBÉM os horários próprios do colaborador
  // (regra 1): sem isso, sábado trabalhado de quem tem horario_entrada
  // virava 'falta' em vez de HE 100%.
  if (jh && jh.dia_util === false) {
    return { minutos: 0, entradaEsperada: null, intervaloMin: 0, toleranciaMin: tolerancia, folga: true };
  }
  // 1) horários próprios do colaborador
  if (entradaColab !== null && saidaColab !== null) {
    let span = saidaColab - entradaColab;
    if (span <= 0) span += 1440; // turno cruza meia-noite
    const minutos = Math.max(0, span - intervaloColab);
    if (minutos > 0) {
      return { minutos, entradaEsperada: entradaColab, intervaloMin: intervaloColab, toleranciaMin: tolerancia };
    }
  }
  const semanal = Number(colab?.jornada_semanal);
  const temSemanal = Number.isFinite(semanal) && semanal > 0;
  // 44h é o DEFAULT do schema (002_colaboradores.sql), não uma escolha do
  // colaborador: semanal customizada (≠44) vence os horários da grade; o
  // default 44h cede para a grade do dia (senão turno 8h da grade virava
  // HE 40min sobre o alvo 7h20 derivado).
  const semanalCustom = temSemanal && semanal !== 44;
  if (semanalCustom) {
    return {
      minutos: Math.round(semanal * 60 / 6),
      entradaEsperada: entradaColab ?? (jh?.entrada ? timeToMin(jh.entrada) : null),
      intervaloMin: intervaloColab,
      toleranciaMin: tolerancia,
    };
  }
  if (jh?.entrada && jh?.saida) {
    let span = timeToMin(jh.saida) - timeToMin(jh.entrada);
    if (span <= 0) span += 1440;
    const int = jh.intervalo_inicio && jh.intervalo_fim
      ? Math.max(0, timeToMin(jh.intervalo_fim) - timeToMin(jh.intervalo_inicio))
      : 0;
    return {
      minutos: Math.max(0, span - int) || 480,
      entradaEsperada: timeToMin(jh.entrada),
      intervaloMin: int,
      toleranciaMin: tolerancia,
    };
  }
  if (temSemanal) {
    // semanal default (44h): sem grade no dia, cai para o alvo derivado.
    return {
      minutos: Math.round(semanal * 60 / 6),
      entradaEsperada: entradaColab ?? (jh?.entrada ? timeToMin(jh.entrada) : null),
      intervaloMin: intervaloColab,
      toleranciaMin: tolerancia,
    };
  }
  const { data: j } = await supabase
    .from('jornadas')
    .select('horario_entrada, horario_saida, intervalo_minutos, carga_horaria_semanal')
    .eq('empresa_id', empresaId)
    .eq('ativa', true)
    .limit(1)
    .maybeSingle();
  if (j) {
    if (j.horario_entrada && j.horario_saida) {
      let span = timeToMin(j.horario_saida) - timeToMin(j.horario_entrada);
      if (span <= 0) span += 1440;
      const int = Number(j.intervalo_minutos) || 0;
      return {
        minutos: Math.max(0, span - int) || 480,
        entradaEsperada: timeToMin(j.horario_entrada),
        intervaloMin: int,
        toleranciaMin: tolerancia,
      };
    }
    const sem = Number(j.carga_horaria_semanal);
    if (Number.isFinite(sem) && sem > 0) {
      return { minutos: Math.round(sem * 60 / 6), entradaEsperada: null, intervaloMin: 0, toleranciaMin: tolerancia };
    }
  }
  return { minutos: 480, entradaEsperada: 480, intervaloMin: 60, toleranciaMin: tolerancia };
};


serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);
  }

  try {
    // CSRF fail-closed
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    // JWT auth obrigatória
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED', undefined, req);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED', undefined, req);
    }
    const userId = userData.user.id;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const body = _pb as any;

    // Dois modos: unitário {colaboradorId, empresaId, data} ou lote
    // {empresaId, dataInicio, dataFim} (botão "Processar Servidor").
    const { colaboradorId, empresaId, data: dataRegistro, dataInicio, dataFim } = body ?? {};
    const lote = !colaboradorId && dataInicio && dataFim;
    // QA-206: data solta chegava ao `new Date(`<valor>T00:00:00`)` e ao filtro de
    // dias — valor não-ISO virava `Invalid Date` e o lote respondia 500 em vez de
    // 400. Validar o formato aqui devolve recusa clara.
    const erroData = (campo: string, valor: unknown): string | null =>
      valor == null || valor === '' ? null : ehDataISO(valor) ? null : `${campo} deve estar no formato AAAA-MM-DD`;
    for (const [campo, valor] of [
      ['data', dataRegistro],
      ['dataInicio', dataInicio],
      ['dataFim', dataFim],
    ] as const) {
      const msg = erroData(campo, valor);
      if (msg) return createErrorResponse(msg, 400, 'BAD_REQUEST', undefined, req);
    }
    if (!empresaId || (!colaboradorId && !lote)) {
      return createErrorResponse(
        'empresaId + (colaboradorId e data) ou (dataInicio e dataFim) obrigatórios',
        400,
        'BAD_REQUEST',
        undefined,
        req,
      );
    }
    // QA-036: `empresaId` entra numa expressão de filtro concatenada (feriados);
    // validar o formato aqui impede que um valor malformado chegue ao PostgREST.
    if (typeof empresaId !== 'string' || !UUID_RE.test(empresaId)) {
      return createErrorResponse('empresaId inválido', 400, 'BAD_REQUEST', undefined, req);
    }

    // Tenant scope: user must belong to empresa
    const { requireRh, requireSelfOrRh } = await import('../_shared/authz.ts');
    if (lote) {
      // Lote altera o ponto de TODOS os colaboradores — só RH/admin.
      const authz = await requireRh(supabase, userId, empresaId, req);
      if (authz.denied) return authz.denied;
    } else {
      // Unitário: o próprio titular ou RH. Pertencer à empresa não basta —
      // sem isso um colega reprocessaria o ponto de outro.
      const { data: dono } = await supabase
        .from('colaboradores')
        .select('user_id')
        .eq('id', colaboradorId)
        .eq('empresa_id', empresaId)
        .maybeSingle();
      // Colaborador de OUTRA empresa (ou inexistente) não pode ser processado
      // pelo RH da empresa informada — sem isso o escopo de tenant era burlado.
      if (!dono) {
        return createErrorResponse('Colaborador não encontrado nesta empresa', 404, 'NOT_FOUND', undefined, req);
      }
      const authz = await requireSelfOrRh(supabase, userId, dono.user_id, empresaId, req);
      if (authz.denied) return authz.denied;
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(supabase, { key: `proc-ponto:${userId}`, limit: 120, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Idempotência transacional
    const idemKey = extractIdempotencyKey(req, body);
    const idem = await beginIdempotency(supabase, {
      endpoint: 'processar-ponto',
      key: idemKey,
      requestBody: { colaboradorId, empresaId, data: dataRegistro, dataInicio, dataFim },
      empresaId,
      userId,
      request: req,
    });
    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;

    // Banco de horas ativo? (config por empresa — acordo individual/coletivo)
    const { data: bhCfg } = await supabase
      .from('banco_horas_config')
      .select('acordo_tipo, compensacao_automatica, prazo_meses')
      .eq('empresa_id', empresaId)
      .limit(1)
      .maybeSingle();
    const bancoAtivo = !!(bhCfg && bhCfg.acordo_tipo && bhCfg.compensacao_automatica !== false);

    // Tolerância de atraso/HE da empresa (configuracoes_ponto). Ausência de
    // linha ou valor nulo mantém o fallback legal de 10 min.
    const { data: pontoCfg } = await supabase
      .from('configuracoes_ponto')
      .select('tolerancia_minutos')
      .eq('empresa_id', empresaId)
      .limit(1)
      .maybeSingle();
    const toleranciaEmpresa = Number.isFinite(Number(pontoCfg?.tolerancia_minutos))
      ? Math.max(0, Number(pontoCfg?.tolerancia_minutos))
      : 10;

    // Feriados da empresa (ou globais) dentro do período processado.
    const { data: feriadosRows } = await supabase
      .from('feriados')
      .select('data')
      .or(`empresa_id.eq.${empresaId},empresa_id.is.null`);
    const feriados = new Set((feriadosRows ?? []).map((f: any) => f.data));

    // 'Hoje' no calendário das batidas (America/Sao_Paulo) — entre 21h e
    // meia-noite em BRT o dia UTC já virou e uma jornada aberta receberia
    // falta indevida se comparássemos com a data UTC.
    const hojeISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const addDia = (iso: string, dias: number) => {
      const d = new Date(`${iso}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + dias);
      return d.toISOString().split('T')[0];
    };

    const processarColaboradorDia = async (colabId: string, dataRef: string) => {
      // Virada de dia: a jornada pertence ao dia da ENTRADA. Se o dia anterior
      // fechou com batida ímpar, a primeira batida de hoje é a saída daquele
      // par — não abre par novo aqui. E a saída de um par aberto hoje pode
      // estar no dia seguinte.
      const dataAnt = addDia(dataRef, -1);
      const dataSeg = addDia(dataRef, 1);
      const [{ data: prevDia }, { data: batidasRaw, error: bErr }] = await Promise.all([
        // Ordem cronológica REAL = hora da batida (ajustes retroativos 671
        // recebem `ordem` sequencial de inserção, não a posição no dia).
        supabase.from('batidas_ponto').select('data,hora,tipo,ordem')
          .eq('colaborador_id', colabId).eq('data', dataAnt)
          .order('hora', { ascending: true })
          .order('ordem', { ascending: true }),
        supabase.from('batidas_ponto').select('*')
          .eq('colaborador_id', colabId)
          .in('data', [dataRef, dataSeg])
          .order('data', { ascending: true })
          .order('hora', { ascending: true })
          .order('ordem', { ascending: true }),
      ]);
      if (bErr) throw bErr;

      // Replay do pareamento de ontem com a MESMA regra de apurarDia (par
      // adjacente; entrada seguinte a entrada deixa a anterior pendente):
      // o que decide é se a ÚLTIMA batida de ontem ficou como entrada aberta —
      // contar entrada/saída separadamente não reproduz a regra.
      let abertaOntem = false;
      for (let i = 0; i < (prevDia ?? []).length;) {
        const cur = prevDia![i];
        const nx = prevDia![i + 1];
        if (cur.tipo === 'saida') { abertaOntem = false; i += 1; continue; }
        // cur é entrada: fecha par só se a próxima for saída; senão fica aberta
        if (nx && nx.tipo === 'saida') { abertaOntem = false; i += 2; continue; }
        abertaOntem = true; i += 1;
      }

      let batidas = batidasRaw ?? [];
      const batidasDoDia = batidas.filter((b: any) => b.data === dataRef);
      if (batidasDoDia.length === 0) {
        return {
          colaborador_id: colabId,
          data: dataRef,
          status: 'sem_registro',
          horas_trabalhadas: '00:00',
          horas_extras: '00:00',
        };
      }
      // Descarta a primeira batida do dia quando ela fecha o turno aberto de
      // ontem (mesma decisão que a apuração de ontem toma). Batida marcada
      // 'entrada' nunca é saída de ontem — abre par novo aqui.
      if (
        abertaOntem &&
        batidas[0]?.data === dataRef &&
        batidas[0]?.tipo !== 'entrada'
      ) {
        batidas = batidas.slice(1);
        // Re-ancora: a lista ainda pode abrir par novo a partir do restante.
      }

      // Erro de consulta não pode virar colab=null silencioso — apurar com
      // defaults num colaborador com horário próprio grava falta/HE errados.
      // select('*'): traz jornada_id onde a coluna existe (migration fixup)
      // e não quebra no canônico onde ela ainda falta.
      const { data: colab, error: colabError } = await supabase
        .from('colaboradores')
        .select('*')
        .eq('id', colabId)
        .maybeSingle();
      if (colabError) throw colabError;

      const diaSemana = new Date(`${dataRef}T12:00:00`).getDay();
      const jornada = await resolverJornada(
        supabase,
        empresaId,
        colab,
        diaSemana,
        dataRef,
        toleranciaEmpresa
      );
      // DSR = domingo, feriado ou folga marcada na grade (dia_util=false).
      const ehDsr = diaSemana === 0 || feriados.has(dataRef) || jornada.folga === true;
      const r = apurarDia(batidas, dataRef, jornada, ehDsr, dataRef === hojeISO);

      const extraTotalMin = r.extra50Min + r.extra100Min;
      let heBancoMin = 0;
      // Compensação: extras vão ao banco quando a empresa tem acordo ativo —
      // nesse caso não são pagas na folha (fim da dupla contagem).
      if (bancoAtivo) {
        heBancoMin = extraTotalMin;
      }
      const pago50 = bancoAtivo ? 0 : r.extra50Min;
      const pago100 = bancoAtivo ? 0 : r.extra100Min;

      // Espelho: cada slot é um turno {entrada, saida|null} em ORDEM
      // CRONOLÓGICA — a saída de um turno que cruza meia-noite aparece no dia
      // da entrada, e entrada pendente mostra saida=null (os painéis de
      // inconsistência detectam turno aberto exatamente por esse null; não
      // reordenar). O registro só tem 3 pares de colunas: no overflow raro,
      // os turnos mais antigos ficam visíveis primeiro.
      const s = r.slots.slice(0, 3);
      const registro = {
        colaborador_id: colabId,
        empresa_id: empresaId,
        data: dataRef,
        entrada_1: s[0]?.entrada?.hora || null,
        saida_1: s[0]?.saida?.hora || null,
        entrada_2: s[1]?.entrada?.hora || null,
        saida_2: s[1]?.saida?.hora || null,
        entrada_3: s[2]?.entrada?.hora || null,
        saida_3: s[2]?.saida?.hora || null,
        horas_trabalhadas: fmt(r.totalMin),
        horas_extras: fmt(extraTotalMin),
        horas_extras_50: fmt(pago50),
        horas_extras_100: fmt(pago100),
        horas_noturnas: fmt(r.noturnoMin),
        he_banco_horas: fmt(heBancoMin),
        horas_falta: fmt(r.faltaMin),
        atraso_minutos: r.atrasoMin,
        // Sem nenhum turno do dia (ex.: a única batida fechou o turno de
        // ontem) o registro não é 'completo' — é ausência de jornada própria.
        // Overflow de turnos (>3 slots) também marca 'incompleto': as colunas
        // não representam todas as batidas — sinaliza revisão manual em vez de
        // omitir silenciosamente um turno fechado (horas seguem contadas).
        status: s.length === 0
          ? 'sem_registro'
          : (r.incompleto || r.slots.length > 3 ? 'incompleto' : 'completo'),
      };

      const { data: regRow, error: uErr } = await supabase
        .from('registros_ponto')
        .upsert(registro, { onConflict: 'colaborador_id,data' })
        .select('id')
        .maybeSingle();
      if (uErr) throw uErr;

      // Crédito no banco de horas idempotente: um único crédito automático
      // por (colaborador, data) — reprocesso atualiza o valor em vez de
      // duplicar lançamentos.
      const MOTIVO_AUTO = 'Horas extras processadas automaticamente';
      const { data: existente } = await supabase
        .from('banco_horas')
        .select('id')
        .eq('colaborador_id', colabId)
        .eq('data', dataRef)
        .eq('tipo', 'credito')
        .eq('motivo', MOTIVO_AUTO)
        .limit(1)
        .maybeSingle();
      // Etapa 194 do QA (ER-17): o espelho do dia acima já checava o erro, mas
      // estas três escritas não — o crédito no banco de horas falhava em
      // silêncio e a resposta devolvia `he_banco_horas` preenchido. O erro
      // sobe com um código próprio para o RH saber o que reprocessar (o
      // reprocesso deste dia é idempotente, ver `existente` acima).
      try {
        const acao = acaoBancoHoras(heBancoMin, !!existente);
        if (acao === 'update' && existente) {
          await mustWrite('banco_horas:update',
            supabase.from('banco_horas').update({ horas: fmt(heBancoMin) }).eq('id', existente.id));
        } else if (acao === 'insert') {
          await mustWrite('banco_horas:insert', supabase.from('banco_horas').insert({
            colaborador_id: colabId,
            empresa_id: empresaId,
            data: dataRef,
            tipo: 'credito',
            horas: fmt(heBancoMin),
            motivo: MOTIVO_AUTO,
            registro_ponto_id: regRow?.id ?? null,
          }));
        } else if (acao === 'delete' && existente) {
          // Reprocesso que zerou o extra remove o crédito automático anterior.
          await mustWrite('banco_horas:delete',
            supabase.from('banco_horas').delete().eq('id', existente.id));
        }
      } catch (erroBancoHoras) {
        throw new ErroBancoHoras(
          `O espelho do dia ${dataRef} foi gravado, mas o crédito no banco de horas NÃO. ` +
          `Reprocesse este dia após corrigir a causa. Detalhe: ${erroBancoHoras instanceof Error ? erroBancoHoras.message : String(erroBancoHoras)}`,
        );
      }

      return {
        colaborador_id: colabId,
        data: dataRef,
        batidas: batidas.length,
        horas_trabalhadas: registro.horas_trabalhadas,
        horas_extras: registro.horas_extras,
        horas_extras_50: registro.horas_extras_50,
        horas_extras_100: registro.horas_extras_100,
        horas_noturnas: registro.horas_noturnas,
        he_banco_horas: registro.he_banco_horas,
        horas_falta: registro.horas_falta,
        atraso_minutos: r.atrasoMin,
        status: registro.status,
      };
    };

    try {
      let responseBody: Record<string, unknown>;

      if (lote) {
        // Modo lote: todos os colaboradores ativos da empresa, cada dia do
        // período com batidas. Limite defensivo de 31 dias por chamada.
        const ini = new Date(`${dataInicio}T00:00:00`);
        const fim = new Date(`${dataFim}T00:00:00`);
        const dias = Math.round((fim.getTime() - ini.getTime()) / 86400000) + 1;
        if (!Number.isFinite(dias) || dias < 1 || dias > 31) {
          await failIdempotency(supabase, idem.id);
          return createErrorResponse('Período inválido (máx. 31 dias)', 400, 'BAD_REQUEST', undefined, req);
        }

        // Leitura paginada: `.select()` sozinho parava no teto do PostgREST
        // (1000) e os colaboradores seguintes ficavam de fora da apuração,
        // em silêncio. `.order('id')` é o desempate exigido pelo offset.
        const colabs = await lerTodasAsPaginas<{ id: string }>(
          (inicio, fimPagina) => supabase
            .from('colaboradores')
            .select('id', { count: 'exact' })
            .eq('empresa_id', empresaId)
            .eq('status', 'ativo')
            .order('id', { ascending: true })
            .range(inicio, fimPagina),
          'colaboradores ativos',
        );

        // Fatiamento por cursor: processa no máximo `fatia` pares
        // (dia × colaborador) e devolve onde parou. O cursor é o id do último
        // colaborador concluído no dia de `dataRef`; `dataRef` aponta o dia
        // corrente. Chamador sem cursor e fila que cabe numa fatia recebem o
        // comportamento antigo (concluido: true, tudo apurado).
        const paresTotais = dias * colabs.length;
        const fatia = Math.min(Math.max(Number(body?.fatia) || FATIA_PADRAO, 1), FATIA_MAXIMA);
        // Modo "faz tudo" quando o chamador não pediu cursor e a fila cabe —
        // mantém compatível quem nunca foi atualizado para repetir.
        const cursorPedido = typeof body?.cursor === 'string' && body.cursor ? String(body.cursor) : null;
        const dataRefPedido = typeof body?.dataRef === 'string' && ehDataISO(String(body.dataRef))
          ? String(body.dataRef)
          : null;
        const fatiar = cursorPedido !== null || dataRefPedido !== null || paresTotais > fatia;

        const diaISO = (idx: number): string => {
          const dt = new Date(ini.getTime() + idx * 86400000);
          return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        };

        let diaAtual = 0;
        let colabAtual = 0;
        if (fatiar) {
          if (dataRefPedido) {
            const idx = Math.round((Date.parse(`${dataRefPedido}T00:00:00`) - ini.getTime()) / 86400000);
            if (!Number.isFinite(idx) || idx < 0 || idx >= dias) {
              await failIdempotency(supabase, idem.id);
              return createErrorResponse(
                `dataRef ${dataRefPedido} está fora do período ${dataInicio}..${dataFim}`,
                400, 'BAD_REQUEST', undefined, req,
              );
            }
            diaAtual = idx;
          }
          if (cursorPedido) {
            const pos = colabs.findIndex((c) => c.id === cursorPedido);
            if (pos < 0) {
              await failIdempotency(supabase, idem.id);
              return createErrorResponse(
                `cursor ${cursorPedido} não é colaborador ativo desta empresa`,
                400, 'BAD_REQUEST', undefined, req,
              );
            }
            colabAtual = pos + 1; // o cursor é o ÚLTIMO concluído: retoma depois dele
            if (colabAtual >= colabs.length) {
              diaAtual += 1;
              colabAtual = 0;
            }
          }
        }

        const diasProcessados: Array<Record<string, unknown>> = [];
        let processados = 0;
        let concluido = true;
        let proximo: { dataRef: string; cursor: string } | null = null;
        let ultimoPar: { dataRef: string; colaboradorId: string } | null = null;

        while (diaAtual < dias) {
          if (fatiar && processados >= fatia) { concluido = false; break; }
          const dataRef = diaISO(diaAtual);
          const fila = colabs.slice(colabAtual, fatiar ? colabAtual + (fatia - processados) : undefined);
          if (fila.length === 0) { diaAtual += 1; colabAtual = 0; continue; }

          for (let i = 0; i < fila.length; i += CONCORRENCIA) {
            const grupo = fila.slice(i, i + CONCORRENCIA);
            const resultados = await Promise.all(grupo.map((c) => processarColaboradorDia(c.id, dataRef)));
            resultados.forEach((r) => {
              if (r.status !== 'sem_registro') diasProcessados.push(r);
            });
            processados += grupo.length;
            ultimoPar = { dataRef, colaboradorId: grupo[grupo.length - 1].id };
          }

          colabAtual += fila.length;
          if (colabAtual >= colabs.length) { diaAtual += 1; colabAtual = 0; }
        }

        if (!concluido && ultimoPar) {
          proximo = { dataRef: ultimoPar.dataRef, cursor: ultimoPar.colaboradorId };
        }

        responseBody = {
          success: true,
          mode: 'lote',
          data_inicio: dataInicio,
          data_fim: dataFim,
          colaboradores: colabs.length,
          dias_processados: diasProcessados.length,
          processados_nesta_fatia: processados,
          pares_totais: paresTotais,
          concluido,
          proximo,
          integrity_hash: await integrityHash({ empresaId, dataInicio, dataFim, dias: diasProcessados.length }),
        };
      } else {
        const dataRef = dataRegistro || hojeISO;
        const r = await processarColaboradorDia(colaboradorId, dataRef);
        responseBody = {
          success: true,
          ...r,
          integrity_hash: await integrityHash({ colaboradorId, dataRef, ...r }),
        };
      }

      await completeIdempotency(supabase, idem.id, 200, responseBody);
      return new Response(JSON.stringify(responseBody), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (error: unknown) {
      await failIdempotency(supabase, idem.id);
      throw error;
    }
  } catch (error) {
    try { captureException(error, { fn: 'processar-ponto' }); } catch { /* noop */ }
    if (error instanceof ErroBancoHoras) {
      return createErrorResponse(error.message, 500, error.codigo, undefined, req);
    }
    return createErrorResponse('Erro interno no processamento de ponto', 500, 'INTERNAL_SERVER_ERROR', undefined, req);
  }
});
