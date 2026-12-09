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
import { ErroBancoHoras, escritasDoDia, minutosAoBanco } from './banco-horas.ts';
import { corsHeaders, createErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { ehDataISO } from '../_shared/timestamp.ts';
import { paginar } from '../_shared/paginar.ts';
import { dividirCreditoNoTeto, type LancamentoBancoHoras } from './tetoBancoHoras.ts';
import { apurarDia, deficitInterjornada, deficitIntrajornada, fmt, intervaloIntrajornada, minutosNoturnos, timeToMin } from './logica.ts';
import { cabeProximoBloco, diaInicial as calcularDiaInicial, filaDoDia } from './fatiamento.ts';
import type { BatidaDia, JornadaDia, ResultadoDia } from './logica.ts';

// QA-239 (ER-06): o lote rodava dia × colaborador em série numa única
// invocação — ~15.500 consultas com 100 colaboradores em 31 dias, estourando o
// tempo limite e deixando a apuração gravada pela metade sem dizer onde parou.
// Agora cada invocação faz no máximo CHUNK_SIZE pares (dia, colaborador) e
// devolve `proximo` para o chamador retomar dali.
const CHUNK_SIZE = 200;
// Tetos de concorrência: `Promise.all` sem limite troca estouro de tempo por
// esgotamento do pool de conexões.
const CONCORRENCIA_COLABORADOR = 5;
const CONCORRENCIA_DIA = 2;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    // QA-239: retomada do lote. `cursor` = último colaborador_id já processado
    // no dia `dataRef`; `dataRef` = dia onde a fatia anterior parou. Ausentes na
    // primeira invocação (comportamento antigo quando tudo cabe numa fatia).
    const cursor = typeof body?.cursor === 'string' && UUID_RE.test(body.cursor) ? body.cursor : null;
    const dataRetomada = typeof body?.dataRef === 'string' && ehDataISO(body.dataRef) ? body.dataRef : null;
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
      .select('acordo_tipo, compensacao_automatica, prazo_meses, saldo_maximo_horas')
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

    // Etapa 125 (RN-23): histórico de banco de horas por colaborador para o teto
    // do crédito. Carregado UMA vez por colaborador (o lote percorre vários dias
    // da mesma pessoa) e mantido com os créditos gravados nesta execução — sem
    // isso o teto de cada dia seria medido sobre um histórico que não inclui o
    // dia anterior desta mesma chamada.
    const lancamentosBancoPorColab = new Map<string, LancamentoBancoHoras[]>();
    const lancamentosDoColaborador = async (id: string): Promise<LancamentoBancoHoras[]> => {
      const emCache = lancamentosBancoPorColab.get(id);
      if (emCache) return emCache;
      const { data: historico } = await supabase
        .from('banco_horas')
        .select('tipo, horas, data, motivo')
        .eq('colaborador_id', id)
        .eq('empresa_id', empresaId);
      const lista = (historico ?? []) as unknown as LancamentoBancoHoras[];
      lancamentosBancoPorColab.set(id, lista);
      return lista;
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

      // ponto-jorn-0219: violações de jornada que a apuração de horas não
      // mostra. Intrajornada (art. 71) sai do próprio dia; interjornada
      // (art. 66) compara a primeira entrada de hoje com a última saída de
      // ontem (relativa à meia-noite de hoje, por isso o -1440).
      const deficitIntraMin = deficitIntrajornada(r.totalMin, intervaloIntrajornada(r.slots));
      const ultimaSaidaOntem = (prevDia ?? [])
        .filter((b: any) => b.tipo !== 'entrada')
        .reduce<string | null>((ult, b: any) => (!ult || b.hora > ult ? b.hora : ult), null);
      const deficitInterMin = deficitInterjornada(
        ultimaSaidaOntem ? timeToMin(ultimaSaidaOntem) - 1440 : null,
        r.slots[0]?.entrada?.hora ? timeToMin(r.slots[0].entrada.hora) : 0,
      );

      // Etapa 124 do QA (RN-23): crédito automático por natureza. A consulta
      // precisa vir antes da decisão — o dia pode ter dois lançamentos (50% e
      // 100%) e o crédito legado, sem natureza, é reaproveitado no reprocesso.
      const MOTIVO_AUTO = 'Horas extras processadas automaticamente';
      const { data: creditoExistente } = await supabase
        .from('banco_horas')
        .select('id,percentual_adicional')
        .eq('colaborador_id', colabId)
        .eq('data', dataRef)
        .eq('tipo', 'credito')
        .eq('motivo', MOTIVO_AUTO);

      const extraTotalMin = r.extra50Min + r.extra100Min;
      // Etapa 125 (RN-23): aplica o teto `saldo_maximo_horas` ANTES de decidir o
      // que entra no banco — o que passar do teto não é compensável (CLT art. 59
      // §3º) e continua como hora extra a pagar na folha. Crédito já vencido pelo
      // `prazo_meses` não ocupa o teto.
      const historicoBanco = bancoAtivo && extraTotalMin > 0 ? await lancamentosDoColaborador(colabId) : [];
      const divisao = bancoAtivo
        ? dividirCreditoNoTeto(r.extra50Min, r.extra100Min, historicoBanco, bhCfg, hojeISO, dataRef)
        : null;
      // Etapa 124 do QA (RN-23): as extras em compensação vão ao banco com a
      // natureza preservada — dia útil (50%) e domingo/feriado (100%) entram
      // em lançamentos distintos. Acordo desligado = paga na folha.
      const escritasBH = escritasDoDia(
        divisao ? divisao.banco50Min : r.extra50Min,
        divisao ? divisao.banco100Min : r.extra100Min,
        bancoAtivo,
        creditoExistente ?? [],
      );
      const heBancoMin = minutosAoBanco(escritasBH);
      const pago50 = divisao ? divisao.pago50Min : r.extra50Min;
      const pago100 = divisao ? divisao.pago100Min : r.extra100Min;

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
        // Item ponto-jorn-0318: este objeto vai direto para o upsert de
        // `registros_ponto`, que NAO tem coluna `status` — o campo fazia o
        // PostgREST recusar a escrita inteira e o espelho do dia nunca era
        // gravado. O estado de completude fica so no retorno HTTP (abaixo),
        // para quem chama decidir; o banco guarda as horas.
      };

      // Classificacao do dia devolvida ao chamador (nao persistida): sem turno
      // proprio (a unica batida fechou o turno de ontem) = 'sem_registro';
      // overflow de turnos (>3 slots) = 'incompleto', sinalizando revisao
      // manual em vez de omitir silenciosamente um turno fechado.
      const statusDia: 'sem_registro' | 'incompleto' | 'completo' =
        s.length === 0 ? 'sem_registro' : r.incompleto || r.slots.length > 3 ? 'incompleto' : 'completo';

      const { data: regRow, error: uErr } = await supabase
        .from('registros_ponto')
        .upsert(registro, { onConflict: 'colaborador_id,data' })
        .select('id')
        .maybeSingle();
      if (uErr) throw uErr;

      // Crédito no banco de horas idempotente, agora por natureza (etapa 124):
      // um lançamento para dia útil (50%) e outro para domingo/feriado (100%).
      // Reprocesso atualiza o valor em vez de duplicar lançamentos.
      //
      // Etapa 194 do QA (ER-17): o espelho do dia acima já checava o erro, mas
      // estas escritas não — o crédito no banco de horas falhava em silêncio e
      // a resposta devolvia `he_banco_horas` preenchido. O erro sobe com um
      // código próprio para o RH saber o que reprocessar (o reprocesso deste
      // dia é idempotente, ver `creditoExistente` acima).
      try {
        for (const escrita of escritasBH) {
          if (escrita.acao === 'update') {
            await mustWrite('banco_horas:update',
              supabase.from('banco_horas').update({
                horas: fmt(escrita.minutos),
                percentual_adicional: escrita.percentual,
              }).eq('id', escrita.id));
          } else if (escrita.acao === 'insert') {
            await mustWrite('banco_horas:insert', supabase.from('banco_horas').insert({
              colaborador_id: colabId,
              empresa_id: empresaId,
              data: dataRef,
              tipo: 'credito',
              horas: fmt(escrita.minutos),
              motivo: MOTIVO_AUTO,
              percentual_adicional: escrita.percentual,
              registro_ponto_id: regRow?.id ?? null,
            }));
          } else {
            // Reprocesso que zerou o extra remove o crédito automático anterior.
            await mustWrite('banco_horas:delete',
              supabase.from('banco_horas').delete().eq('id', escrita.id));
          }
        }
      } catch (erroBancoHoras) {
        throw new ErroBancoHoras(
          `O espelho do dia ${dataRef} foi gravado, mas o crédito no banco de horas NÃO. ` +
          `Reprocesse este dia após corrigir a causa. Detalhe: ${erroBancoHoras instanceof Error ? erroBancoHoras.message : String(erroBancoHoras)}`,
        );
      }

      // Etapa 125: mantém o histórico em memória coerente com o que acabou de ser
      // gravado, para o teto dos próximos dias deste lote. `dividirCreditoNoTeto`
      // ignora o crédito do dia recalculado, então o reprocesso segue idempotente.
      const historicoEmCache = lancamentosBancoPorColab.get(colabId);
      if (historicoEmCache) {
        const semOCreditoDoDia = historicoEmCache.filter(
          (l) => !(String(l.data ?? '').slice(0, 10) === dataRef && l.tipo === 'credito' && l.motivo === MOTIVO_AUTO),
        );
        for (const escrita of escritasBH) {
          if (escrita.acao === 'delete') continue;
          semOCreditoDoDia.push({
            tipo: 'credito',
            horas: fmt(escrita.minutos),
            data: dataRef,
            motivo: MOTIVO_AUTO,
          });
        }
        lancamentosBancoPorColab.set(colabId, semOCreditoDoDia);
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
        // Vem do calculo do dia, nao do payload do upsert (ver statusDia).
        status: statusDia,
        // Minutos de intervalo faltantes por exigencia legal (art. 71 e 66).
        deficit_intrajornada_min: deficitIntraMin,
        deficit_interjornada_min: deficitInterMin,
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
        const dataDoDia = (d: number): string => {
          const dt = new Date(ini.getTime() + d * 86400000);
          return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        };
        // QA-239: dia inicial = o que a fatia anterior indicou, senão o começo
        // do período. Só aceita um dia dentro do período pedido.
        const diaInicial = calcularDiaInicial(dataInicio, dataRetomada, dias);

        const colabs = await paginar<{ id: string }>(
          (inicio, limite) =>
            supabase
              .from('colaboradores')
              .select('id')
              .eq('empresa_id', empresaId)
              .eq('status', 'ativo')
              .order('id')
              .range(inicio, limite),
          'colaboradores do lote de ponto',
        );

        const diasProcessados: Array<Record<string, unknown>> = [];
        let paresFeitos = 0;
        // `cursor: null` = a fatia acabou exatamente no fim de um dia; a
        // próxima invocação recomeça o dia seguinte do primeiro colaborador.
        let proximo: { dataRef: string; cursor: string | null } | null = null;

        for (let d = diaInicial; d < dias && !proximo; d++) {
          const dataRef = dataDoDia(d);
          // Retomada no meio do dia: só os colaboradores depois do cursor.
          const fila = filaDoDia(colabs, d === diaInicial, cursor);
          let i = 0;
          while (i < fila.length) {
            const loteAtual = fila.slice(i, i + CONCORRENCIA_COLABORADOR);
            // Chega à fronteira da fatia com trabalho feito → para aqui e devolve
            // o par (dia, cursor) para a próxima invocação retomar neste ponto.
            if (!cabeProximoBloco(paresFeitos, loteAtual.length, CHUNK_SIZE)) {
              proximo = { dataRef, cursor: i > 0 ? fila[i - 1].id : null };
              break;
            }
            const resultados = await Promise.all(
              loteAtual.map((c) => processarColaboradorDia(c.id, dataRef)),
            );
            for (const r of resultados) {
              if (r.status !== 'sem_registro') diasProcessados.push(r);
            }
            paresFeitos += loteAtual.length;
            i += CONCORRENCIA_COLABORADOR;
          }
        }

        responseBody = {
          success: true,
          mode: 'lote',
          data_inicio: dataInicio,
          data_fim: dataFim,
          colaboradores: colabs.length,
          dias_processados: diasProcessados.length,
          pares_processados: paresFeitos,
          concluido: proximo === null,
          ...(proximo ? { proximo } : {}),
          integrity_hash: await integrityHash({ empresaId, dataInicio, dataFim, dias: diasProcessados.length, pares: paresFeitos }),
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
