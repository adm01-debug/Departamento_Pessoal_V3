import { type ExpedienteDepartamento, expedienteCompleto } from '../_shared/expediente.ts';
import { type FeriadoCadastrado, feriadoValeEm, type Local, lugarPorDepartamento } from '../_shared/feriadoDoLocal.ts';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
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
import { contamNoDia } from '../_shared/batidaQueConta.ts';
// Etapa 124 (RN-23): o crédito automático vai ao banco separado por natureza
// (50% em dia útil, 100% em domingo/feriado). Etapa 125: o teto
// `saldo_maximo_horas` divide a extra entre saldo e folha antes da gravação.
import { ErroBancoHoras, escritasDoDia, minutosAoBanco } from './banco-horas.ts';
import { dividirCreditoNoTeto } from './tetoBancoHoras.ts';
import { corsHeaders, createErrorResponse, createFieldErrorResponse, validateRequest } from '../_shared/contract.ts';
import { uuidPg } from '../_shared/schemas/common.ts';
import { ehDataISO } from '../_shared/timestamp.ts';
import { paginar } from '../_shared/paginar.ts';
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


// QA-206: data solta chegava ao `new Date(...)` e ao filtro de dias — valor
// não-ISO virava `Invalid Date` e o lote respondia 500.
const dataOpcional = z
  .string()
  .refine((v) => v === '' || ehDataISO(v), 'deve estar no formato AAAA-MM-DD')
  .nullish();

// QA-036: `empresaId` entra numa expressão de filtro concatenada (feriados);
// o formato validado aqui impede que valor malformado chegue ao PostgREST.
const BodySchema = z
  .object({
    empresaId: uuidPg('empresaId inválido'),
    colaboradorId: uuidPg('colaboradorId inválido').nullish(),
    data: dataOpcional,
    dataInicio: dataOpcional,
    dataFim: dataOpcional,
    cursor: uuidPg('cursor inválido').nullish(),
    dataRef: dataOpcional,
  })
  .passthrough()
  .refine((b) => b.colaboradorId || (b.dataInicio && b.dataFim), {
    message: 'Informe colaboradorId (um dia) ou dataInicio e dataFim (lote)',
    path: ['colaboradorId'],
  });

// Resolve a jornada do colaborador para o dia, da regra mais específica para a mais geral:
// 0) escala do dia (escalas_trabalho → turnos)
// 1) grade da jornada LIGADA à pessoa: dia_util=false é folga (trabalhar na folga → HE 100%)
// 2) horário próprio (horario_entrada/saida/intervalo)
// 3) grade ou horário da jornada ligada
// 4) horário do departamento, quando está completo; jornada_semanal própria divide pelos dias dele
// 5) a confirmar: conta o trabalhado, sem hora extra, falta nem atraso
// Até 27/12/2026 quem não tinha jornada ligada usava a de qualquer pessoa da empresa, ou 8 horas, ou a
// semana dividida por 6 dias: hora extra e falta saíam de um horário que ninguém tinha dito.
const resolverJornada = async (
  supabase: any,
  empresaId: string,
  colab: any,
  diaSemana: number,
  dataRef: string | undefined,
  toleranciaEmpresa: number,
  departamento: ExpedienteDepartamento | null,
): Promise<JornadaDia> => {
  // Tolerância vem de configuracoes_ponto.tolerancia_minutos (tela de Regras
  // de Ponto). Era 10 fixo: a configuração salva nunca chegava ao cálculo de
  // atraso nem ao gatilho de HE (logica.ts:137/146 — tudo ou nada).
  const tolerancia = toleranciaEmpresa;
  const FOLGA: JornadaDia = { minutos: 0, entradaEsperada: null, intervaloMin: 0, toleranciaMin: tolerancia, folga: true };
  const A_CONFIRMAR: JornadaDia = { minutos: 0, entradaEsperada: null, intervaloMin: 0, toleranciaMin: tolerancia, aConfirmar: true };
  // Os dias são os do departamento. Sem eles, só segunda a sexta são certos: o sábado pode ser 5x2 ou 6x1.
  const dias = departamento?.expediente_dias?.length ? departamento.expediente_dias : null;
  const foraDosDias = (): JornadaDia | null =>
    dias ? (dias.includes(diaSemana) ? null : FOLGA) : diaSemana >= 1 && diaSemana <= 5 ? null : A_CONFIRMAR;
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
  // Dia útil prevalece sobre folga; cada consulta é limit(1) com ordem determinística.
  const fetchDia = async (apenasUteis: boolean) => {
    let q = supabase
      .from('jornadas_horarios')
      .select('entrada, saida, intervalo_inicio, intervalo_fim, dia_util, jornadas!inner(empresa_id, ativa)')
      .eq('dia_semana', diaSemana)
      .eq('jornadas.ativa', true)
      .order('id')
      .limit(1)
      .maybeSingle();
    // jornada_id filtra a grade do colaborador, mas o escopo de tenant
    // (empresa_id) é mantido SEMPRE — um vínculo apontando para jornada de
    // outra empresa não pode ler/aplicar grade de outro tenant.
    q = q.eq('jornada_id', colab.jornada_id).eq('jornadas.empresa_id', empresaId);
    q = apenasUteis ? q.or('dia_util.is.null,dia_util.eq.true') : q.eq('dia_util', false);
    const { data, error } = await q;
    if (error) throw error;
    return data;
  };
  const jh = colab?.jornada_id ? (await fetchDia(true)) ?? (await fetchDia(false)) : null;
  // Folga só por configuração EXPLÍCITA do dia (dia_util=false) — grade
  // parcial sem linha de sábado não é descanso: poderia ser 5x2 ou 6x1.
  // A folga configurada vence TAMBÉM os horários próprios do colaborador
  // (regra 1): sem isso, sábado trabalhado de quem tem horario_entrada
  // virava 'falta' em vez de HE 100%.
  if (jh && jh.dia_util === false) {
    return FOLGA;
  }
  // 2) horários próprios do colaborador
  if (entradaColab !== null && saidaColab !== null) {
    let span = saidaColab - entradaColab;
    if (span <= 0) span += 1440; // turno cruza meia-noite
    const minutos = Math.max(0, span - intervaloColab);
    if (minutos > 0) {
      const fora = jh ? null : foraDosDias();
      if (fora) return fora;
      return { minutos, entradaEsperada: entradaColab, intervaloMin: intervaloColab, toleranciaMin: tolerancia };
    }
  }
  if (jh?.entrada && jh?.saida) {
    let span = timeToMin(jh.saida) - timeToMin(jh.entrada);
    if (span <= 0) span += 1440;
    const int = jh.intervalo_inicio && jh.intervalo_fim
      ? Math.max(0, timeToMin(jh.intervalo_fim) - timeToMin(jh.intervalo_inicio))
      : 0;
    if (span - int > 0) {
      return { minutos: span - int, entradaEsperada: timeToMin(jh.entrada), intervaloMin: int, toleranciaMin: tolerancia };
    }
  }
  const expediente = expedienteCompleto(departamento);
  // Jornada ligada sem grade do dia: o horário é o dela.
  if (colab?.jornada_id && !jh) {
    const { data: j, error: jErr } = await supabase
      .from('jornadas')
      .select('horario_entrada, horario_saida, intervalo_minutos')
      .eq('id', colab.jornada_id)
      .eq('empresa_id', empresaId)
      .eq('ativa', true)
      .maybeSingle();
    if (jErr) throw jErr;
    if (j?.horario_entrada && j?.horario_saida) {
      const fora = foraDosDias();
      if (fora) return fora;
      let span = timeToMin(j.horario_saida) - timeToMin(j.horario_entrada);
      if (span <= 0) span += 1440;
      const int = Number(j.intervalo_minutos) || 0;
      if (span - int > 0) {
        return { minutos: span - int, entradaEsperada: timeToMin(j.horario_entrada), intervaloMin: int, toleranciaMin: tolerancia };
      }
    }
  }
  if (expediente) {
    if (!expediente.dias.includes(diaSemana)) return FOLGA;
    // 44h é o DEFAULT do schema (002_colaboradores.sql), não uma escolha: só outro valor é jornada própria.
    const semanal = Number(colab?.jornada_semanal);
    const propria = Number.isFinite(semanal) && semanal > 0 && semanal !== 44;
    return {
      minutos: propria ? Math.round(semanal * 60 / expediente.dias.length) : expediente.minutos,
      entradaEsperada: propria ? null : expediente.entrada,
      intervaloMin: expediente.intervalo,
      toleranciaMin: tolerancia,
    };
  }
  return A_CONFIRMAR;
};


export const handler = async (req: Request): Promise<Response> => {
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

    const { data: entrada, errorResponse: _pe } = await validateRequest(req, BodySchema);
    if (_pe) return _pe;
    const body = entrada!;

    // Dois modos: unitário {colaboradorId, empresaId, data} ou lote
    // {empresaId, dataInicio, dataFim} (botão "Processar Servidor").
    const { colaboradorId, empresaId, data: dataRegistro, dataInicio, dataFim } = body;
    const lote = !colaboradorId && dataInicio && dataFim;
    // QA-239: retomada do lote. `cursor` = último colaborador_id já processado
    // no dia `dataRef`; `dataRef` = dia onde a fatia anterior parou. Ausentes na
    // primeira invocação (comportamento antigo quando tudo cabe numa fatia).
    const cursor = body.cursor ?? null;
    const dataRetomada = body.dataRef || null;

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
    // Cada pessoa segue os feriados de onde trabalha. Falha de leitura para tudo:
    // sem a lista, hora de feriado sairia a 50% em silêncio.
    const [feriadosRes, departamentosRes, empresaRes] = await Promise.all([
      supabase.from('feriados').select('data, uf, cidade').or(`empresa_id.eq.${empresaId},empresa_id.is.null`),
      supabase.from('departamentos').select('nome, uf, cidade, expediente_dias, expediente_entrada, expediente_saida, expediente_intervalo_minutos').eq('empresa_id', empresaId).eq('ativo', true),
      supabase.from('empresas').select('uf, cidade').eq('id', empresaId).maybeSingle(),
    ]);
    for (const r of [feriadosRes, departamentosRes, empresaRes]) if (r.error) throw r.error;
    const feriados = (feriadosRes.data ?? []) as FeriadoCadastrado[];
    const lugarDe = lugarPorDepartamento((departamentosRes.data ?? []) as any[], empresaRes.data as Local | null);
    const nomeDoDepto = (s: unknown) => String(s ?? '').trim().toLowerCase();
    const departamentoDe = new Map(((departamentosRes.data ?? []) as any[]).map((d) => [nomeDoDepto(d.nome), d as ExpedienteDepartamento]));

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
      const [{ data: prevTodas }, { data: batidasTodas, error: bErr }] = await Promise.all([
        // Ordem cronológica REAL = hora da batida (ajustes retroativos 671
        // recebem `ordem` sequencial de inserção, não a posição no dia).
        supabase.from('batidas_ponto').select('*')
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
      // A batida corrigida continua guardada e não conta no dia.
      const prevDia = contamNoDia(prevTodas);
      const batidasRaw = contamNoDia(batidasTodas);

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
        toleranciaEmpresa,
        departamentoDe.get(nomeDoDepto(colab?.departamento)) ?? null,
      );
      // DSR = domingo, feriado ou folga marcada na grade (dia_util=false).
      const lugar = lugarDe(colab?.departamento);
      const ehFeriado = feriados.some((f) => f.data === dataRef && feriadoValeEm(f, lugar));
      const ehDsr = diaSemana === 0 || ehFeriado || jornada.folga === true;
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

      // Crédito no banco de horas idempotente por natureza (etapa 124): um
      // lançamento para dia útil (50%) e outro para domingo/feriado (100%).
      // Reprocesso atualiza o valor em vez de duplicar lançamentos, e o crédito
      // legado (sem natureza) é reaproveitado no primeiro reprocesso. A leitura
      // vem antes do cálculo porque o saldo vigente (etapa 125) não pode contar
      // duas vezes o crédito deste dia.
      const MOTIVO_AUTO = 'Horas extras processadas automaticamente';
      const { data: creditoExistente } = await supabase
        .from('banco_horas')
        .select('id,horas,percentual_adicional')
        .eq('colaborador_id', colabId)
        .eq('data', dataRef)
        .eq('tipo', 'credito')
        .eq('motivo', MOTIVO_AUTO);

      const extraTotalMin = r.extra50Min + r.extra100Min;
      // Etapa 125 (RN-23): o teto `saldo_maximo_horas` divide a extra entre
      // saldo e folha, contra o saldo VIGENTE — crédito consumido por débito
      // (FIFO, o mais antigo primeiro) e crédito vencido há mais de
      // `prazo_meses` (CLT art. 59 §2º/§3º, padrão 6 meses) não conta para o
      // teto. `ignorarData: dataRef` exclui o crédito deste dia do histórico,
      // para o reprocesso ser idempotente (ver `creditoExistente` acima).
      let quota = { banco50Min: 0, banco100Min: 0, pago50Min: r.extra50Min, pago100Min: r.extra100Min };
      if (bancoAtivo) {
        const { data: movimentos, error: movErr } = await supabase
          .from('banco_horas')
          .select('tipo, horas, data')
          .eq('colaborador_id', colabId);
        if (movErr) throw movErr;
        quota = dividirCreditoNoTeto(
          r.extra50Min,
          r.extra100Min,
          movimentos ?? [],
          { prazo_meses: bhCfg?.prazo_meses, saldo_maximo_horas: bhCfg?.saldo_maximo_horas },
          dataRef,
          dataRef
        );
      }
      // Etapa 124 do QA (RN-23): as extras em compensação vão ao banco com a
      // natureza preservada — dia útil (50%) e domingo/feriado (100%) entram
      // em lançamentos distintos. Acordo desligado = paga na folha.
      const escritasBH = escritasDoDia(quota.banco50Min, quota.banco100Min, bancoAtivo, creditoExistente ?? []);
      const heBancoMin = minutosAoBanco(escritasBH);
      const pago50 = quota.pago50Min;
      const pago100 = quota.pago100Min;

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

      // Escrita do crédito automático por natureza (etapa 124) — as linhas já
      // foram lidas no início do dia (`creditoExistente`), porque o saldo
      // vigente da etapa 125 precisa excluí-las.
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
          return createFieldErrorResponse('dataFim', 'Período inválido (máx. 31 dias)', req);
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
        const r = await processarColaboradorDia(colaboradorId!, dataRef);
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
};

if (import.meta.main) serve(handler);
