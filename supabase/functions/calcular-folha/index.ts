// Onda 25 — Hardening crítico do motor de folha:
// • JWT obrigatório + CSRF fail-closed
// • Tenant scope estrito (user_belongs_to_empresa + is_admin fallback)
// • Bloqueio de recálculo de folha FECHADA
// • Chunking (batches de 500 colaboradores) para evitar OOM
// • Precisão financeira via helper round2 + banker-safe
// • Auditoria PAYROLL_CALC em audit_log
// • Sem vazamento de PII em erros; captureException em falhas
import { createClient } from "npm:@supabase/supabase-js@2.112.4";
import { validateRequest, corsHeaders, createErrorResponse } from '../_shared/contract.ts';
import { calcularFolhaSchema } from '../_shared/schemas/common.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh, type AdminClient } from '../_shared/authz.ts';
import { requireAal2 } from '../_shared/aal2.ts';
import { captureException } from '../_shared/sentry.ts';
import { beginIdempotency, completeIdempotency, failIdempotency, extractIdempotencyKey } from '../_shared/idempotency.ts';
import { integrityHash as computeIntegrityHash } from '../_shared/integrityHash.ts';
import { calcularINSS } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
import { roundCents, somaCents, truncCents } from '../_shared/money.ts';
import { calcularInsalubridade, calcularPericulosidade } from '../_shared/adicionaisRisco.ts';
<<<<<<< HEAD
import { conferirTabelas, divisorDaHora, divisoresDoMes, lerDivisores, pesoDaHora } from '../_shared/tabelasLegais.ts';
import { CONTRATOS_NA_FOLHA } from '../_shared/contratosNaFolha.ts';
import { salarioFamilia } from '../_shared/salarioFamilia.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
import {
  diasTrabalhados, FERIAS_FOLHA_SELECT, feriasDoMes, type FeriasNoMes, type FeriasRegistro, FeriasSemReciboError, marcaFerias, salarioSemFerias,
} from '../_shared/feriasNaFolha.ts';
||||||| 451674af61
=======
import { conferirTabelas, divisorDaHora, divisoresDoMes, lerDivisores, pesoDaHora } from '../_shared/tabelasLegais.ts';
import { CONTRATOS_NA_FOLHA } from '../_shared/contratosNaFolha.ts';
import { salarioFamilia } from '../_shared/salarioFamilia.ts';
import { descansoDoMes } from '../_shared/descansoRemunerado.ts';
import { lugarPorDepartamento } from '../_shared/feriadoDoLocal.ts';
import { horasDoDia } from '../_shared/horasDoPonto.ts';
import { CHAVE_NOTURNO, percentualNoturno as percentualNoturnoDe } from '../_shared/percentualNoturno.ts';
import { respostaTabelaAusente } from '../_shared/respostaTabelaAusente.ts';
import {
  diasTrabalhados, FERIAS_FOLHA_SELECT, feriasDoMes, type FeriasNoMes, type FeriasRegistro, FeriasSemReciboError, marcaFerias, salarioSemFerias,
} from '../_shared/feriasNaFolha.ts';
>>>>>>> origin/claude/feat-lote3-261229-1055
import type { Database } from '../../../src/integrations/supabase/types.ts';


const CHUNK_SIZE = 500;
const MAX_COLABORADORES = 50_000;

const PAYROLL_TYPE = 'mensal';

// Etapa 116: arredondamento pela politica unica (docs/agentes/arredondamento.md).
// Verbas de pagamento arredondam half-up; tributos e contribuicoes truncam
// (IN RFB 2110/2022); toda soma de verbas acontece em centavos inteiros.
const round2 = roundCents;
// IN RFB 2110/2022: contribuições previdenciárias e IR truncam centavos
const trunc2 = truncCents;

// Handler exportado para teste de contrato (etapa 275); servidor so no entrypoint.
export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  let idempotencyId: string | undefined;
  let admin: ReturnType<typeof createClient<Database>> | undefined;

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

    const userClient = createClient<any>(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
    // Etapa 310: calcular a folha decide o valor de todos os holerites, então
    // exige o mesmo step-up AAL2 que fechar/reabrir. Antes do rate limit e da
    // idempotência, para não gastar claim em requisição recusada.
    const aal = requireAal2(req);
    if (!aal.ok) return aal.response!;
    const userId = userData.user.id;

    const { data, errorResponse } = await validateRequest(req, calcularFolhaSchema);
    if (errorResponse) return errorResponse;
    const { empresa_id, competencia } = data!;
    // Antes de reservar idempotência e de gravar o cabeçalho: sem a tabela oficial
    // da competência a folha não é calculada. Antes, o cabeçalho era gravado como
    // 'calculada' com total zero e só depois o INSS recusava o ano.
    const tabelasProvisorias = conferirTabelas(competencia);
    // Intervalo de datas da competência (AAAA-MM) para a apuração de ponto.
    const [anoComp, mesComp] = competencia.split('-').map(Number);
    const dataInicio = `${competencia}-01`;
    const dataFim = new Date(Date.UTC(anoComp, mesComp, 0)).toISOString().slice(0, 10);
    // Extrai a chave de idempotência DEPOIS de parsear o body — permite fallback via body
    // (alguns navegadores/proxies removem headers custom em preflights antigos).
    const idempotencyKey = extractIdempotencyKey(req, data);

    admin = createClient<Database>(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // Etapa 241: `gravarItens`/`gravarCabecalho` são funções nomeadas; o TS não
    // propaga o narrowing de `admin` (variável externa) para dentro delas, então
    // o resto do fluxo usa a constante abaixo.
    const db = admin;
    // Etapa 198: ver o comentario de `gravarCabecalho` — RPC nova passa por
    // aqui enquanto `types.ts` nao a conhece.
    const dbUntyped = userClient;

    // Rate limit — cálculo de folha é pesado: 20 req / min / usuário
    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `calc-folha:${userId}`, limit: 20, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // Tenant scope (antes de qualquer efeito colateral / idempotência)
    // Papel, não apenas vínculo: o padrão anterior (`!belongs && !isAdmin`)
    // era um OU — pertencer à empresa já bastava, e o is_admin apenas somava
    // o admin global. Qualquer colaborador autenticado passava.
    {
      // AdminClient is deliberately untyped over Database (see authz.ts);
      // this narrows the strictly-typed client for that shared boundary.
      const authz = await requireRh(admin as unknown as AdminClient, userId, empresa_id, req);
      if (authz.denied) return authz.denied;
    }
    // Férias que tocam o mês, antes de gravar: férias sem recibo calculado param a folha.
    const { data: feriasRows, error: feriasErr } = await admin
      .from('ferias')
      .select(FERIAS_FOLHA_SELECT)
      .eq('empresa_id', empresa_id)
      .gte('data_fim', dataInicio)
      .lte('data_inicio', dataFim);
    if (feriasErr) throw feriasErr;
    let feriasPorColaborador: Map<string, FeriasNoMes>;
    try {
      feriasPorColaborador = feriasDoMes((feriasRows ?? []) as unknown as FeriasRegistro[], competencia);
    } catch (e) {
      if (e instanceof FeriasSemReciboError) return createErrorResponse(e.message, 422, e.code);
      throw e;
    }

    // Idempotência — Onda 41
    // Payload canonicalizado (empresa_id + competencia + userId) evita replay cruzado entre usuários.
    const idem = await beginIdempotency(admin, {
      endpoint: 'calcular-folha',
      key: idempotencyKey,
      requestBody: { empresa_id, competencia, user_id: userId },
      empresaId: empresa_id,
      userId,
      request: req,
    });

    // Auditoria detalhada de conflito/replay/duplicidade de Idempotency-Key.
    // Best-effort — falha no audit_log NUNCA bloqueia a resposta ao cliente.
    if (idem.reason && idem.reason !== 'NEW') {
      try {
        await admin.from('audit_log').insert({
          tabela: 'idempotency_keys',
          registro_id: idem.existingId ?? idem.id ?? crypto.randomUUID(),
          acao: idem.reason === 'REPLAY' ? 'IDEMPOTENCY_REPLAY' : 'IDEMPOTENCY_CONFLICT',
          user_id: userId,
          dados_novos: {
            endpoint: 'calcular-folha',
            empresa_id,
            competencia,
            key_hash: idem.keyHash ?? null,
            request_hash: idem.requestHash ?? null,
            existing_id: idem.existingId ?? null,
            outcome: idem.replay ? 'replay_served' : idem.conflict ? 'conflict_rejected' : 'retry_allowed',
            timestamp: new Date().toISOString(),
          },
        });
      } catch { /* noop */ }
    }

    if (idem.replay) return idem.replay;
    if (idem.conflict) return idem.conflict;
    idempotencyId = idem.id;


    // Bloqueia recálculo de folha em estados terminais (fechada / aprovada / transmitida ao eSocial).
    // Estes estados representam consolidação contábil ou envio externo — qualquer recálculo
    // exigiria reabrir a folha via fluxo auditado (`reabrir-folha`).
    const BLOCKED_STATUSES = new Set(['fechada', 'aprovada', 'transmitida', 'homologada']);
    const { data: folhaExistente, error: folhaErr } = await admin
      .from('folhas_pagamento')
      .select('id, status, version, esocial_status')
      .eq('empresa_id', empresa_id)
      .eq('competencia', competencia)
      .eq('tipo', PAYROLL_TYPE)
      .maybeSingle();
    // Sem saber o estado, uma folha fechada seria recalculada.
    if (folhaErr) throw folhaErr;

    if (folhaExistente && BLOCKED_STATUSES.has(String(folhaExistente.status))) {
      // Auditoria bloqueante (best-effort) — registra tentativa negada de recálculo.
      try {
        await admin.from('audit_log').insert({
          tabela: 'folhas_pagamento',
          registro_id: folhaExistente.id,
          acao: 'PAYROLL_CALC_BLOCKED',
          user_id: userId,
          dados_novos: {
            empresa_id,
            competencia,
            status_atual: folhaExistente.status,
            esocial_status: folhaExistente.esocial_status ?? null,
            version: folhaExistente.version ?? null,
            idempotency_id: idempotencyId ?? null,
            reason: 'PAYROLL_LOCKED',
          },
        });
      } catch { /* auditoria não-bloqueante para o retorno de erro */ }

      await failIdempotency(admin, idempotencyId);
      return new Response(
        JSON.stringify({
          error: `Folha em estado '${folhaExistente.status}' — recálculo bloqueado. Reabra a folha antes de recalcular.`,
          code: 'PAYROLL_LOCKED',
          folha_id: folhaExistente.id,
          status_atual: folhaExistente.status,
          competencia,
          reabrir_endpoint: 'reabrir-folha',
        }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }


    // Contagem prévia p/ hard-cap
    const { count: totalColabs, error: totalErr } = await admin
      .from('colaboradores')
      .select('id', { count: 'exact', head: true })
      .eq('empresa_id', empresa_id)
<<<<<<< HEAD
      .in('status', ['ativo', 'ferias']) // quem está de férias continua na folha
      .in('tipo_contrato', CONTRATOS_NA_FOLHA);
||||||| 451674af61
      .eq('status', 'ativo');
=======
      .in('status', ['ativo', 'ferias']) // quem está de férias continua na folha
      .in('tipo_contrato', CONTRATOS_NA_FOLHA);
    if (totalErr) throw totalErr;
>>>>>>> origin/claude/feat-lote3-261229-1055

    if (!totalColabs) {
      await failIdempotency(admin, idempotencyId);
      return createErrorResponse('Nenhum colaborador ativo', 404, 'NOT_FOUND');
    }
    if (totalColabs > MAX_COLABORADORES) {
      await failIdempotency(admin, idempotencyId);
      return createErrorResponse(`Limite excedido (${MAX_COLABORADORES})`, 413, 'PAYLOAD_TOO_LARGE');
    }

    // Percentual do adicional noturno negociado na CCT (piso legal: 20%) —
    // mesma chave lida pelo front em `parametrosFolhaService`, senão o mesmo
    // colaborador fecha com valor diferente no lote do front e na edge.
    const { data: cfgNoturno, error: noturnoErr } = await admin
      .from('configuracoes')
      .select('valor')
      .eq('chave', CHAVE_NOTURNO)
      .maybeSingle();
    if (noturnoErr) throw noturnoErr;
    const percentualNoturno = percentualNoturnoDe(cfgNoturno?.valor);

<<<<<<< HEAD
    // Divisor da hora por data, o mesmo lido pela tela (`parametrosFolhaService.divisores`).
    // Falha de leitura para o cálculo: divisor errado calado pagaria a hora a menos.
    const { data: divisoresRows, error: divisoresErr } = await admin
      .from('parametros_fiscais')
      .select('vigencia_inicio, valor_fixo')
      .eq('tipo', 'divisor_hora')
      .eq('ativo', true);
    if (divisoresErr) throw divisoresErr;
    const divisores = lerDivisores(divisoresRows);

    // DSR real da competência: domingos + feriados (empresa ou nacionais) —
    // mesmo cômputo do cálculo em lote do front (calculoLoteService).
    const { data: feriadosMes, error: feriadosErr } = await admin
      .from('feriados')
      .select('data, empresa_id')
      .gte('data', dataInicio)
      .lte('data', dataFim);
    if (feriadosErr) throw feriadosErr;
    // Set único de datas DSR — feriado em domingo conta uma vez só.
    const dsrDatas = new Set<string>(
      (feriadosMes ?? [])
        .filter((f) => f.empresa_id === null || f.empresa_id === empresa_id)
        .map((f) => f.data),
    );
    for (let d = 1; d <= diasNoMes; d++) {
      if (new Date(Date.UTC(anoComp, mesComp - 1, d)).getUTCDay() === 0) {
        dsrDatas.add(`${competencia}-${String(d).padStart(2, '0')}`);
      }
    }
    const domingosFeriados = dsrDatas.size;
    const diasUteis = Math.max(0, diasNoMes - domingosFeriados);
||||||| 451674af61
    // DSR real da competência: domingos + feriados (empresa ou nacionais) —
    // mesmo cômputo do cálculo em lote do front (calculoLoteService).
    const { data: feriadosMes, error: feriadosErr } = await admin
      .from('feriados')
      .select('data, empresa_id')
      .gte('data', dataInicio)
      .lte('data', dataFim);
    if (feriadosErr) throw feriadosErr;
    // Set único de datas DSR — feriado em domingo conta uma vez só.
    const dsrDatas = new Set<string>(
      (feriadosMes ?? [])
        .filter((f) => f.empresa_id === null || f.empresa_id === empresa_id)
        .map((f) => f.data),
    );
    for (let d = 1; d <= diasNoMes; d++) {
      if (new Date(Date.UTC(anoComp, mesComp - 1, d)).getUTCDay() === 0) {
        dsrDatas.add(`${competencia}-${String(d).padStart(2, '0')}`);
      }
    }
    const domingosFeriados = dsrDatas.size;
    const diasUteis = Math.max(0, diasNoMes - domingosFeriados);
=======
    // Divisor da hora por data, o mesmo lido pela tela (`parametrosFolhaService.divisores`).
    // Falha de leitura para o cálculo: divisor errado calado pagaria a hora a menos.
    const { data: divisoresRows, error: divisoresErr } = await admin
      .from('parametros_fiscais')
      .select('vigencia_inicio, valor_fixo')
      .eq('tipo', 'divisor_hora')
      .eq('ativo', true);
    if (divisoresErr) throw divisoresErr;
    const divisores = lerDivisores(divisoresRows);

    // Descanso remunerado: domingos + feriados de onde cada pessoa trabalha.
    // Mesma conta do cálculo em lote da tela (calculoLoteService).
    const [feriadosRes, lugaresRes, empresaRes] = await Promise.all([
      admin.from('feriados').select('data, uf, cidade, empresa_id').gte('data', dataInicio).lte('data', dataFim),
      admin.from('departamentos').select('nome, uf, cidade').eq('empresa_id', empresa_id).eq('ativo', true),
      admin.from('empresas').select('uf, cidade').eq('id', empresa_id).maybeSingle(),
    ]);
    for (const r of [feriadosRes, lugaresRes, empresaRes]) if (r.error) throw r.error;
    const feriadosMes = (feriadosRes.data ?? []).filter((f) => f.empresa_id === null || f.empresa_id === empresa_id);
    const lugarDe = lugarPorDepartamento(lugaresRes.data ?? [], empresaRes.data);
>>>>>>> origin/claude/feat-lote3-261229-1055

    // Chunked fetch
    // Totais da folha — precisam existir antes do folhaPayload.
    const totais = { bruto: 0, descontos: 0, liquido: 0, fgts: 0, inss: 0, irrf: 0 };

    // Lock otimista na versão lida no início: se outra execução concorrente
    // (idempotency key diferente — outro usuário/dispositivo) gravou primeiro,
    // o update casa 0 linhas e viramos 409 em vez de last-writer-wins
    // silencioso, que misturava itens de duas execuções com totais de uma só.
    //
    // Etapa 241 (ER-22): o cabeçalho passou a ser gravado ANTES do laço de
    // cálculo (antes era depois), porque os itens agora são gravados chunk a
    // chunk e cada lote precisa do `folha_id`. Se o cálculo falhar no meio, a
    // folha fica com itens parciais e o cabeçalho com os totais de antes — o
    // mesmo desfecho do upsert único que falhasse depois de gravar parte, e o
    // recálculo reconcilia o conjunto (`aRemover`, mais abaixo).
    const folhaPayload = {
      empresa_id,
      competencia,
      tipo: PAYROLL_TYPE,
      status: 'calculada' as const,
      total_proventos: totais.bruto,
      total_descontos: totais.descontos,
      total_liquido: totais.liquido,
      total_fgts: totais.fgts,
      total_colaboradores: totalColabs,
      data_calculo: new Date().toISOString(),
    };

    interface FolhaItemCalculado {
      colaborador_id: string;
      nome: string;
      cargo: string;
      salario_bruto: number;
      inss: number;
      irrf: number;
      fgts: number;
      total_descontos: number;
      salario_liquido: number;
      baseInss: number;
      baseIrrf: number;
      baseFgts: number;
    }
    const itens: FolhaItemCalculado[] = [];
    // Etapa 241 (ER-22): `itens` é esvaziado a cada chunk de 500 logo depois de
    // persistido, então contagem e conjunto de colaboradores calculados vivem
    // fora dele (snapshot de integridade, auditoria, resposta e reconciliação).
    let totalItens = 0;
    const calculados = new Set<string>();
    const eventosPorColaborador = new Map<string, Array<{ codigo: string; descricao: string; tipo: 'provento' | 'desconto'; valor: number }>>();
    const salarioBasePorColaborador = new Map<string, number>();
    const jornadaPorColaborador = new Map<string, number | string | null>();
    // Dados cadastrais exigidos por `holerites` (NOT NULL no schema canônico).
    const cpfsPorColaborador = new Map<string, string>();
    const departamentosPorColaborador = new Map<string, string>();
    const totalDependentesPorColaborador = new Map<string, number>();
    // Etapa 241: gravarCabecalho() retorna (não lança) a Response 409 de
    // corrida; `folha` é o cabeçalho gravado, usado pelos itens.
    let upserted: { id: string } | null = null;

    const cabecalhoErro = await gravarCabecalho();
    if (cabecalhoErro) return cabecalhoErro;
    const folha = upserted as unknown as { id: string };

    for (let offset = 0; offset < totalColabs; offset += CHUNK_SIZE) {
      const { data: colabs, error: e } = await admin
        .from('colaboradores')
        .select('id, nome_completo, salario_base, cargo, departamento, cpf, jornada_horas_mensais, periculosidade, insalubridade_grau')
        .eq('empresa_id', empresa_id)
        .in('status', ['ativo', 'ferias'])
        .in('tipo_contrato', CONTRATOS_NA_FOLHA)
        .range(offset, offset + CHUNK_SIZE - 1);
      if (e) throw e;
      if (!colabs?.length) break;

      // Dependentes para fins de IRRF (public.dependentes.para_irrf) — uma
      // única query em lote por chunk, evita N+1 por colaborador.
      //
      // `para_irrf` replaced the long-retired `ir_dependente` column (see
      // 20251216164756_...sql / 20260724001000_fix_dependentes_missing_para_columns.sql).
      // This call was never updated: under the previous `createClient<any>`
      // typing PostgREST's "column ir_dependente does not exist" error was
      // silently discarded (`const { data: depsRows }` never read `error`),
      // so every payroll run counted zero IRRF dependents for every
      // employee, overwithholding IRRF for anyone with real dependents.
      // Now that `admin` is typed against the generated schema, this was
      // a compile error instead of a silent runtime one; also stopped
      // discarding the query's error going forward.
      const colabIds = colabs.map((c) => c.id);
      const { data: depsRows, error: depsErr } = await admin
        .from('dependentes')
        .select('colaborador_id, para_irrf, para_salario_familia')
        .in('colaborador_id', colabIds);
      if (depsErr) throw depsErr;
      const dependentesPorColaborador = new Map<string, number>();
      const salFamiliaDepsPorColaborador = new Map<string, number>();
      for (const c of colabs ?? []) {
        cpfsPorColaborador.set(c.id as string, (c.cpf as string | null) ?? 'N/A');
        departamentosPorColaborador.set(c.id as string, (c.departamento as string | null) ?? 'N/A');
      }
      for (const d of depsRows ?? []) {
        const key = d.colaborador_id as string;
        if (d.para_irrf === true) dependentesPorColaborador.set(key, (dependentesPorColaborador.get(key) ?? 0) + 1);
        if (d.para_salario_familia === true) {
          salFamiliaDepsPorColaborador.set(key, (salFamiliaDepsPorColaborador.get(key) ?? 0) + 1);
        }
      }
      for (const [key, qtd] of dependentesPorColaborador) totalDependentesPorColaborador.set(key, qtd);

      // Apuração de ponto aprovada da competência (HE 50%/100%, adicional
      // noturno) — uma query em lote por chunk. Fonte: registros_ponto
      // aprovado (mesmo critério do cálculo em lote do front);
      // solicitacoes_hora_extra é só a pré-aprovação, não entra aqui para
      // não duplicar horas já apuradas.
      const { data: pontoRows, error: pontoErr } = await admin
        .from('registros_ponto')
        .select('colaborador_id, data, horas_extras, horas_extras_50, horas_extras_100, horas_noturnas, he_banco_horas, horas_falta')
        .eq('empresa_id', empresa_id)
        .eq('aprovado', true)
        .gte('data', dataInicio)
        .lte('data', dataFim)
        .in('colaborador_id', colabIds);
      if (pontoErr) throw pontoErr;
      const variaveisPorColaborador = new Map<string, { he50: number; he100: number; noturno: number; faltas: number }>();
      const jornadaDoCadastro = new Map(colabs.map((c) => [c.id as string, c.jornada_horas_mensais]));
      for (const r of pontoRows ?? []) {
        // Divisor que muda no meio do mês (ex.: dia 16): a hora de cada dia entra com o peso dele.
        const peso = pesoDaHora(r.data, jornadaDoCadastro.get(r.colaborador_id), divisores);
        const acc = variaveisPorColaborador.get(r.colaborador_id) ?? { he50: 0, he100: 0, noturno: 0, faltas: 0 };
<<<<<<< HEAD
        // Legado = colunas da onda 5 NULL (registro anterior a elas): o total
        // de horas_extras vira HE 50%, como o front faz. '00:00' gravado é
        // zero explícito, não legado — senão horas já enviadas ao banco de
        // horas seriam pagas de novo.
        const legado = r.horas_extras_50 === null && r.horas_extras_100 === null && r.he_banco_horas === null;
        if (legado) {
          acc.he50 += intervalParaHoras(r.horas_extras) * peso;
        } else {
          acc.he50 += intervalParaHoras(r.horas_extras_50) * peso;
          acc.he100 += intervalParaHoras(r.horas_extras_100) * peso;
        }
        acc.noturno += intervalParaHoras(r.horas_noturnas) * peso;
        acc.faltas += intervalParaHoras(r.horas_falta) * peso;
||||||| 451674af61
        // Legado = colunas da onda 5 NULL (registro anterior a elas): o total
        // de horas_extras vira HE 50%, como o front faz. '00:00' gravado é
        // zero explícito, não legado — senão horas já enviadas ao banco de
        // horas seriam pagas de novo.
        const legado = r.horas_extras_50 === null && r.horas_extras_100 === null && r.he_banco_horas === null;
        if (legado) {
          acc.he50 += intervalParaHoras(r.horas_extras);
        } else {
          acc.he50 += intervalParaHoras(r.horas_extras_50);
          acc.he100 += intervalParaHoras(r.horas_extras_100);
        }
        acc.noturno += intervalParaHoras(r.horas_noturnas);
        acc.faltas += intervalParaHoras(r.horas_falta);
=======
        const h = horasDoDia(r);
        acc.he50 += h.he50 * peso;
        acc.he100 += h.he100 * peso;
        acc.noturno += h.noturno * peso;
        acc.faltas += h.faltas * peso;
>>>>>>> origin/claude/feat-lote3-261229-1055
        variaveisPorColaborador.set(r.colaborador_id, acc);
      }

      // Eventos variáveis lançados — mesma leitura do lote do front
      // (calculoLoteService): competência 'YYYY-MM' (manual) ou 'YYYY-MM-01'
      // (geração automática de férias), com a rubrica embutida.
      const { data: eventosRows, error: eventosErr } = await admin
        .from('eventos_variaveis')
        .select('colaborador_id, valor, origem_ferias_id, rubrica:rubricas_folha(codigo, descricao, tipo, incide_inss, incide_irrf, incide_fgts)')
        .eq('empresa_id', empresa_id)
        .in('competencia', [competencia, dataInicio])
        .in('colaborador_id', colabIds);
      if (eventosErr) throw eventosErr;
      // Etapa 129/131: a rubrica declara em qual base o provento entra
      // (rubricas_folha.incide_*). Ausente/false-y explícito = incide, para que
      // lançamento sem rubrica cadastrada não mude de resultado.
      const eventosVariaveisPorColaborador = new Map<string, Array<{ codigo: string; descricao: string; tipo: 'provento' | 'desconto'; valor: number; incideInss?: boolean; incideIrrf?: boolean; incideFgts?: boolean }>>();
      for (const ev of eventosRows ?? []) {
        const rubrica = ev.rubrica as { codigo: string; descricao: string; tipo: string; incide_inss?: boolean | null; incide_irrf?: boolean | null; incide_fgts?: boolean | null } | null;
        const tipo = rubrica?.tipo;
        if (!rubrica || (tipo !== 'provento' && tipo !== 'desconto')) continue;
        // As férias entram pelo recibo (feriasDoMes), não pelas linhas geradas para a contabilidade.
        if (ev.origem_ferias_id) continue;
        const lista = eventosVariaveisPorColaborador.get(ev.colaborador_id) ?? [];
        lista.push({
          codigo: rubrica.codigo,
          descricao: rubrica.descricao,
          tipo,
          valor: Number(ev.valor),
          incideInss: rubrica.incide_inss !== false,
          incideIrrf: rubrica.incide_irrf !== false,
          incideFgts: rubrica.incide_fgts !== false,
        });
        eventosVariaveisPorColaborador.set(ev.colaborador_id, lista);
      }

      // Benefícios ativos (VT / coparticipação) — mesma regra do lote do
      // front. Fallback legacy só quando o colaborador não tem vínculo na
      // tabela unificada.
      const { data: beneficiosRows, error: beneficiosErr } = await admin
        .from('beneficios_colaborador')
        .select('colaborador_id, valor, desconto, beneficio:tipos_beneficio(nome, codigo)')
        .in('colaborador_id', colabIds)
        .eq('ativo', true);
      if (beneficiosErr) throw beneficiosErr;
      const beneficiosPorColaborador = new Map<string, NonNullable<typeof beneficiosRows>>();
      for (const b of beneficiosRows ?? []) {
        const lista = beneficiosPorColaborador.get(b.colaborador_id) ?? [];
        lista.push(b);
        beneficiosPorColaborador.set(b.colaborador_id, lista);
      }
      const { data: vtRows, error: vtErr } = await admin
        .from('vales_transporte')
        .select('colaborador_id, valor_mensal')
        .in('colaborador_id', colabIds)
        .eq('optante', true);
      if (vtErr) throw vtErr;
      const { data: vaRows, error: vaErr } = await admin
        .from('vales_alimentacao')
        .select('colaborador_id, valor_mensal, tipo')
        .in('colaborador_id', colabIds)
        .eq('ativo', true);
      if (vaErr) throw vaErr;
      const vtPorColaborador = new Map((vtRows ?? []).filter((v) => v.colaborador_id).map((v) => [v.colaborador_id as string, v]));
      const vaPorColaborador = new Map<string, NonNullable<typeof vaRows>>();
      for (const v of vaRows ?? []) {
        if (!v.colaborador_id) continue;
        const lista = vaPorColaborador.get(v.colaborador_id) ?? [];
        lista.push(v);
        vaPorColaborador.set(v.colaborador_id, lista);
      }

      // Cadastros que alimentam o cálculo — ponte cadastros→folha
      // (pensão alimentícia, consignado e adiantamento aprovado). Mesma
      // agregação aplicada no lote do front (calculoLoteService).
      const { data: pensoesRows, error: pensoesErr } = await admin
        .from('pensoes')
        // O banco ao vivo não tem `pensoes.empresa_id` (42703): filtra pela
        // empresa do colaborador via inner join.
        .select('colaborador_id, percentual, valor_fixo, beneficiario, colaboradores!pensoes_colaborador_id_fkey!inner(empresa_id)')
        .eq('colaboradores.empresa_id', empresa_id)
        .eq('ativo', true)
        .in('colaborador_id', colabIds);
      if (pensoesErr) throw pensoesErr;
      const pensoesPorColaborador = new Map<string, NonNullable<typeof pensoesRows>>();
      for (const p of pensoesRows ?? []) {
        if (!p.colaborador_id) continue;
        const lista = pensoesPorColaborador.get(p.colaborador_id) ?? [];
        lista.push(p);
        pensoesPorColaborador.set(p.colaborador_id, lista);
      }
      const { data: consignadosRows, error: consignadosErr } = await admin
        .from('emprestimos_consignados')
        .select('colaborador_id, valor_parcela, numero_parcelas, parcelas_pagas, instituicao_financeira')
        .eq('empresa_id', empresa_id)
        .eq('status', 'ativo')
        .in('colaborador_id', colabIds);
      if (consignadosErr) throw consignadosErr;
      const consignadosPorColaborador = new Map<string, NonNullable<typeof consignadosRows>>();
      for (const e of consignadosRows ?? []) {
        if (!e.colaborador_id) continue;
        if ((e.parcelas_pagas ?? 0) >= (e.numero_parcelas ?? 0)) continue;
        const lista = consignadosPorColaborador.get(e.colaborador_id) ?? [];
        lista.push(e);
        consignadosPorColaborador.set(e.colaborador_id, lista);
      }
      const { data: adiantamentosRows, error: adiantamentosErr } = await admin
        .from('adiantamentos_salariais')
        .select('colaborador_id, valor_solicitado')
        .eq('empresa_id', empresa_id)
        .eq('status', 'aprovado')
        .eq('competencia_desconto', competencia)
        .in('colaborador_id', colabIds);
      if (adiantamentosErr) throw adiantamentosErr;
      const adiantamentosPorColaborador = new Map<string, NonNullable<typeof adiantamentosRows>>();
      for (const a of adiantamentosRows ?? []) {
        if (!a.colaborador_id) continue;
        const lista = adiantamentosPorColaborador.get(a.colaborador_id) ?? [];
        lista.push(a);
        adiantamentosPorColaborador.set(a.colaborador_id, lista);
      }

      for (const c of colabs) {
        const { diasUteis, domingosFeriados } = descansoDoMes(competencia, feriadosMes, lugarDe(c.departamento));
        const salarioBase = Number(c.salario_base) || 0;
        const ferias = feriasPorColaborador.get(c.id);
        const diasFerias = ferias?.dias ?? 0;
        const salarioDoMes = salarioSemFerias(salarioBase, competencia, diasFerias);
        const jornada = divisorDaHora(competencia, c.jornada_horas_mensais, divisores);
        const variaveis = variaveisPorColaborador.get(c.id) ?? { he50: 0, he100: 0, noturno: 0, faltas: 0 };

        // Mesmas fórmulas do motor do front (trabalhista-base.ts +
        // folhaCalc.processar): HE a 50%/100% sobre a hora contratual,
        // adicional noturno 20% com hora reduzida (52min30s), DSR só
        // sobre as HE e faltas descontadas pela hora contratual. Tudo
        // integra a base tributável (INSS/IRRF/FGTS).
        const valorHora = jornada > 0 ? salarioBase / jornada : 0;
        // Etapa 116: provento de folha arredonda half-up (era truncado na edge, ao
        // contrario do front, e a mesma verba fechava diferente nos dois motores).
        const he50Valor = round2(valorHora * 1.5 * variaveis.he50);
        const he100Valor = round2(valorHora * 2 * variaveis.he100);
        const noturnoValor = round2(valorHora * variaveis.noturno * (60 / 52.5) * (percentualNoturno / 100));
        const dsrValor = diasUteis > 0 && domingosFeriados > 0
          ? round2(((he50Valor + he100Valor) / diasUteis) * domingosFeriados)
          : 0;
        const valorFaltas = round2(valorHora * variaveis.faltas);

        // Adicionais de risco (NR-15 / CLT art. 193): o cadastro já guardava
        // `periculosidade` e `insalubridade_grau` e a tela anunciava que
        // entravam na folha, mas o motor nunca lia os campos — quem trabalha
        // em área insalubre ou perigosa saía sem o adicional devido.
        const insalubridadeValor = calcularInsalubridade(c.insalubridade_grau, competencia);
        const periculosidadeValor = c.periculosidade === true ? calcularPericulosidade(salarioBase) : 0;

        const eventos: Array<{ codigo: string; descricao: string; tipo: 'provento' | 'desconto'; valor: number; incideInss?: boolean; incideIrrf?: boolean; incideFgts?: boolean }> = [
          {
            codigo: '1000',
            descricao: diasFerias > 0 ? `Salário (${diasTrabalhados(competencia, diasFerias)} dias)` : 'Salário Base',
            tipo: 'provento',
            valor: salarioDoMes,
          },
          ...(ferias?.eventos ?? []),
        ];
        if (periculosidadeValor > 0) {
          eventos.push({ codigo: '1012', descricao: 'Adicional de Periculosidade 30%', tipo: 'provento', valor: periculosidadeValor });
        }
        if (insalubridadeValor > 0) {
          eventos.push({ codigo: '1013', descricao: `Adicional de Insalubridade ${c.insalubridade_grau}%`, tipo: 'provento', valor: insalubridadeValor });
        }
        if (he50Valor > 0) eventos.push({ codigo: '1001', descricao: 'Horas Extras 50%', tipo: 'provento', valor: he50Valor });
        if (he100Valor > 0) eventos.push({ codigo: '1002', descricao: 'Horas Extras 100%', tipo: 'provento', valor: he100Valor });
        if (noturnoValor > 0)
          eventos.push({
            codigo: '1004',
            descricao: `Adicional Noturno ${percentualNoturno}%`,
            tipo: 'provento',
            valor: noturnoValor,
          });
        if (dsrValor > 0) eventos.push({ codigo: '1003', descricao: 'DSR sobre Horas Extras', tipo: 'provento', valor: dsrValor });

        // Eventos variáveis lançados (comissão, bônus, adicionais por
        // rubrica etc.) — o código já vem da rubrica cadastrada.
        const eventosVariaveis = eventosVariaveisPorColaborador.get(c.id) ?? [];
        for (const ev of eventosVariaveis) eventos.push(ev);

        // Salário-família: depois de todos os proventos, porque o limite é a remuneração do mês.
        // Etapa 131: benefício previdenciário, fora das bases de INSS, IRRF e FGTS.
        const cotaFamilia = salarioFamilia(salFamiliaDepsPorColaborador.get(c.id as string) ?? 0, salarioBase, eventos, competencia);
        if (cotaFamilia > 0) {
          eventos.push({ codigo: '1010', descricao: 'Salário-Família', tipo: 'provento', valor: cotaFamilia, incideInss: false, incideIrrf: false, incideFgts: false });
        }

        // Descontos cadastrais: benefícios (VT 6% + coparticipação),
        // pensão, consignado e adiantamento aprovado na competência.
        const descontosVariaveis: Array<{ codigo: string; descricao: string; tipo: 'desconto'; valor: number }> = [];
        const vinculos = beneficiosPorColaborador.get(c.id) ?? [];
        if (vinculos.length > 0) {
          for (const v of vinculos) {
            const beneficio = v.beneficio as { nome: string; codigo: string } | null;
            if (!beneficio) continue;
            if (beneficio.codigo === 'VT') {
              const descontoVT = Math.min(Number(v.valor ?? 0), salarioDoMes * 0.06);
              if (descontoVT > 0) {
                descontosVariaveis.push({ codigo: '5010', descricao: 'Desconto Vale Transporte (Portaria 671)', tipo: 'desconto', valor: trunc2(descontoVT) });
              }
            } else if (v.desconto) {
              descontosVariaveis.push({ codigo: '5020', descricao: `Coparticipação ${beneficio.nome}`, tipo: 'desconto', valor: Number(v.desconto) });
            }
          }
        } else {
          const vtLegacy = vtPorColaborador.get(c.id);
          if (vtLegacy) {
            const descontoVT = Math.min(Number(vtLegacy.valor_mensal ?? 0), salarioDoMes * 0.06);
            if (descontoVT > 0) {
              descontosVariaveis.push({ codigo: '5010', descricao: 'Desconto Vale Transporte (Legacy)', tipo: 'desconto', valor: trunc2(descontoVT) });
            }
          }
          for (const v of vaPorColaborador.get(c.id) ?? []) {
            const desc = v.valor_mensal ? Number(v.valor_mensal) * 0.2 : 0;
            if (desc > 0) {
              descontosVariaveis.push({ codigo: '5020', descricao: `Coparticipação ${v.tipo || 'Ticket'} (Legacy)`, tipo: 'desconto', valor: trunc2(desc) });
            }
          }
        }
        let pensaoValor = 0;
        for (const p of pensoesPorColaborador.get(c.id) ?? []) {
          const valor = p.percentual ? salarioBase * (Number(p.percentual) / 100) : Number(p.valor_fixo ?? 0);
          if (valor > 0) {
            pensaoValor = somaCents([pensaoValor, valor]);
            descontosVariaveis.push({ codigo: '5015', descricao: `Pensão Alimentícia${p.beneficiario ? ` — ${p.beneficiario}` : ''}`, tipo: 'desconto', valor: round2(valor) });
          }
        }
        for (const e of consignadosPorColaborador.get(c.id) ?? []) {
          const valor = Number(e.valor_parcela ?? 0);
          if (valor > 0) {
            descontosVariaveis.push({ codigo: '5016', descricao: `Consignado${e.instituicao_financeira ? ` — ${e.instituicao_financeira}` : ''}`, tipo: 'desconto', valor });
          }
        }
        for (const a of adiantamentosPorColaborador.get(c.id) ?? []) {
          const valor = Number(a.valor_solicitado ?? 0);
          if (valor > 0) {
            descontosVariaveis.push({ codigo: '5017', descricao: 'Adiantamento Salarial', tipo: 'desconto', valor });
          }
        }
        if (valorFaltas > 0) {
          descontosVariaveis.push({ codigo: '5005', descricao: 'Faltas e Atrasos', tipo: 'desconto', valor: valorFaltas });
        }
        for (const d of descontosVariaveis) eventos.push(d);

        // Base tributável = proventos − faltas (mesma convenção do front).
        // Etapa 129/131: cada tributo tem sua própria base, somando só os
        // proventos cuja rubrica incide nela (`!== false` preserva o
        // comportamento anterior para evento sem rubrica).
        const proventos = somaCents(eventos.filter((e) => e.tipo === 'provento').map((e) => e.valor));
        const somaBase = (flag: 'incideInss' | 'incideIrrf' | 'incideFgts') =>
          Math.max(0, somaCents([...eventos.filter((e) => e.tipo === 'provento' && e[flag] !== false).map((e) => e.valor), -valorFaltas]));
        const baseInss = somaBase('incideInss');
        const baseIrrf = somaBase('incideIrrf');
        const baseFgts = somaBase('incideFgts');
        const bruto = round2(proventos);
        // O INSS é um só no mês; o que o recibo de férias já descontou não se cobra de novo.
        const inssFerias = ferias?.inss ?? 0;
        const inssDaFolha = Math.max(0, somaCents([calcularINSS(baseInss, competencia), -inssFerias]));
        const inss = somaCents([inssDaFolha, inssFerias]);
        const dependentes = dependentesPorColaborador.get(c.id as string) ?? 0;
        // Pensão deduz da base legal do IRRF (outrasDeducoes).
        const irrfDaFolha = calcIRRF(baseIrrf, dependentes, competencia, pensaoValor, diasFerias > 0 ? inssDaFolha : undefined);
        const irrf = somaCents([irrfDaFolha, ferias?.irrf ?? 0]);
        const fgts = trunc2(baseFgts * 0.08);
        // Etapa folha-paga-0692: eventos variáveis de tipo 'desconto' (rubrica
        // cadastrada, ex. lançamento manual) entravam no holerite via `eventos`
        // mas não abatiam o líquido — só descontosVariaveis (benefício/pensão/
        // consignado/adiantamento/faltas) entrava nesta soma.
        const descontosEventosVariaveis = somaCents(
          eventosVariaveis.filter((e) => e.tipo === 'desconto').map((e) => e.valor),
        );
        const descontosFerias = (ferias?.eventos ?? []).filter((e) => e.tipo === 'desconto').map((e) => e.valor);
        const descontos = round2(
          somaCents([inssDaFolha, irrfDaFolha, ...descontosFerias, ...descontosVariaveis.map((d) => d.valor), descontosEventosVariaveis]),
        );
        const liquido = round2(bruto - descontos);
        eventos.push({ codigo: '5000', descricao: 'Desconto INSS', tipo: 'desconto', valor: inssDaFolha });
        if (irrfDaFolha > 0) eventos.push({ codigo: '5001', descricao: 'Desconto IRRF', tipo: 'desconto', valor: irrfDaFolha });
        eventosPorColaborador.set(c.id, eventos);
        salarioBasePorColaborador.set(c.id, salarioBase);
        jornadaPorColaborador.set(c.id, c.jornada_horas_mensais);

        itens.push({
          colaborador_id: c.id,
          nome: c.nome_completo,
          cargo: c.cargo,
          salario_bruto: bruto,
          inss, irrf, fgts,
          total_descontos: descontos,
          salario_liquido: liquido,
          baseInss, baseIrrf, baseFgts,
        });
        totalItens += 1;

        totais.bruto = round2(totais.bruto + bruto);
        totais.descontos = round2(totais.descontos + descontos);
        totais.liquido = round2(totais.liquido + liquido);
        totais.fgts = round2(totais.fgts + fgts);
        totais.inss = round2(totais.inss + inss);
        totais.irrf = round2(totais.irrf + irrf);
      }

      // Etapa 241 (ER-22): grava o chunk recém-calculado e o descarta. Antes,
      // `itens` acumulava a folha inteira e saía num único upsert no fim — com
      // o teto de 50.000 colaboradores isso era uma requisição de centenas de
      // MB e memória O(linhas) no isolate, que já era cuidado só na leitura.
      if (itens.length >= CHUNK_SIZE) await gravarItens(itens.splice(0, itens.length));
    }

    // Etapa 198 (ER-01): cabecalho, itens, remocao dos orfaos e auditoria saem
    // de transacao unica no banco (RPC `qa198_*`), e nao de quatro caminhos
    // PostgREST com quatro commits. Ver a migration 20261219150000.
    //
    // `admin` (alias de createClient<Database>) e tipado pelo
    // `src/integrations/supabase/types.ts`, que so ganha as RPCs novas quando
    // forem aplicadas em producao e o arquivo for regenerado. Ate la a chamada
    // e feita pelo `userClient` sem generico — mesmo idioma usado no
    // `rpc(...)` da etapa 145 em emprestimo-consignado.
    async function gravarCabecalho(): Promise<Response | null> {
      const expectedVersion = folhaExistente ? Number(folhaExistente.version ?? 1) : 0;
      const res = await dbUntyped.rpc('qa198_folha_cabecalho', {
        p_empresa_id: empresa_id,
        p_competencia: competencia,
        p_tipo: PAYROLL_TYPE,
        p_payload: folhaPayload,
        p_expected_version: expectedVersion,
        p_folha_id: folhaExistente ? String(folhaExistente.id) : undefined,
      });
      const codigo = String((res.error as { code?: string } | null)?.code ?? '');
      const conflito = res.error && (
        codigo === '23505'
        || String(res.error.message ?? '').includes('qa198_version_conflict')
      );
      if (conflito) {
        // Duas execucoes na mesma competencia: uma cria/atualiza, a outra perde
        // aqui. Antes o perdedor so descobria no `version` errado; agora o lock
        // e o lock otimista estao na mesma transacao.
        try {
          await db.from('folha_lock_conflicts').insert({
            folha_id: folhaExistente?.id as string,
            empresa_id,
            competencia,
            version_esperada: expectedVersion,
            version_atual: expectedVersion + 1,
            user_id: userId,
          });
        } catch { /* auditoria best-effort */ }
        await failIdempotency(db, idempotencyId);
        return createErrorResponse(
          'Recálculo concorrente detectado nesta competência — aguarde e tente novamente',
          409,
          'PAYROLL_RACE'
        );
      }
      if (res.error) throw res.error;
      const retorno = res.data as unknown as { id?: string } | null;
      if (!retorno?.id) throw new Error('Falha ao gravar cabeçalho da folha');
      upserted = { id: retorno.id };
      return null;
    }

    // Persist the same canonical item-level result returned to the caller.
    // The compound unique constraint and conflict target make retries and
    // recalculations idempotent instead of creating duplicate payroll rows.
    //
    // Etapa 241 (ER-22): virou função para ser chamada a cada chunk de 500,
    // dentro do laço de cálculo. Como o laço roda ANTES desta declaração, usa
    // `function` (hoisted) e não `const` — `const` daria TS2454.
    async function gravarItens(lote: FolhaItemCalculado[]) {
      const itemRows = lote.map((item) => ({
        folha_id: folha.id,
        colaborador_id: item.colaborador_id,
        salario_base: salarioBasePorColaborador.get(item.colaborador_id) ?? item.salario_bruto,
        total_proventos: item.salario_bruto,
        total_descontos: item.total_descontos,
        total_liquido: item.salario_liquido,
        inss_mes: item.inss,
        irrf_mes: item.irrf,
        fgts_mes: item.fgts,
        detalhes: {
          inss: item.inss,
          irrf: item.irrf,
          fgts: item.fgts,
          // As guias saem daqui: mesma chave que a tela grava (folhaCalc.processar).
          baseInss: item.baseInss,
          baseIrrf: item.baseIrrf,
          baseFgts: item.baseFgts,
          detalheEventos: eventosPorColaborador.get(item.colaborador_id) ?? [],
          divisor_hora: divisoresDoMes(competencia, jornadaPorColaborador.get(item.colaborador_id), divisores),
          ...(feriasPorColaborador.has(item.colaborador_id) && { ferias: marcaFerias(feriasPorColaborador.get(item.colaborador_id)!) }),
          ...(tabelasProvisorias.length > 0 ? { tabelas_provisorias: tabelasProvisorias } : {}),
        },
      }));
      const { error: itemUpsertError } = await dbUntyped.rpc('qa198_folha_itens', {
        p_folha_id: folha.id,
        p_itens: itemRows,
      });
      if (itemUpsertError) throw itemUpsertError;

      // E-FLX-02: o holerite é a fonte de verdade financeira do colaborador e o
      // que `verifyFolhaIntegrity` soma contra `folha_itens` antes de fechar a
      // folha. Antes disso nada criava esta linha com valores (só
      // `assinarHolerite` gravava dados cadastrais, totais zerados), então
      // `fechar-folha` caía em FOLHA_EMPTY. Mesma chave de conflito de
      // `folha_itens` para o recálculo ser idempotente.
      const holeriteRows = lote.map((item) => ({
        folha_id: folha.id,
        colaborador_id: item.colaborador_id,
        colaborador_nome: item.nome ?? 'N/A',
        colaborador_cpf: cpfsPorColaborador.get(item.colaborador_id) ?? 'N/A',
        colaborador_cargo: item.cargo ?? 'N/A',
        colaborador_departamento: departamentosPorColaborador.get(item.colaborador_id) ?? 'N/A',
        salario_base: salarioBasePorColaborador.get(item.colaborador_id) ?? item.salario_bruto,
        total_proventos: item.salario_bruto,
        total_descontos: item.total_descontos,
        liquido: item.salario_liquido,
        valor_inss: item.inss,
        valor_irrf: item.irrf,
        valor_fgts: item.fgts,
        dependentes_irrf: totalDependentesPorColaborador.get(item.colaborador_id) ?? 0,
      }));
      // QA-302: não sobrescrever holerite já assinado — mesma guarda que o
      // gatilho trg_sync_holerite_folha_item já aplica para UPDATE/INSERT em
      // folha_itens (migrations/20261012120000: "WHERE h.assinado IS NOT
      // TRUE"). Este upsert é direto em holerites, por fora do gatilho, e
      // sem a guarda sobrescrevia proventos/descontos/líquido de um holerite
      // que o colaborador já assinou — quebra de não-repudiabilidade.
      const { data: assinados, error: assinadosError } = await db
        .from('holerites')
        .select('colaborador_id')
        .eq('folha_id', folha.id)
        .eq('assinado', true)
        .in('colaborador_id', lote.map((item) => item.colaborador_id));
      if (assinadosError) throw assinadosError;
      const idsAssinados = new Set((assinados ?? []).map((h) => h.colaborador_id));
      const holeriteRowsParaGravar = holeriteRows.filter((row) => !idsAssinados.has(row.colaborador_id));
      const { error: holeriteUpsertError } = await db
        .from('holerites')
        .upsert(holeriteRowsParaGravar, { onConflict: 'folha_id,colaborador_id' });
      if (holeriteUpsertError) throw holeriteUpsertError;

      for (const item of lote) calculados.add(item.colaborador_id);
    }

    // Sobra da última fatia (o laço só grava quando atinge CHUNK_SIZE).
    if (itens.length) await gravarItens(itens.splice(0, itens.length));

    // Etapa 241 (ER-22): o cabeçalho é gravado antes do cálculo (os itens
    // dependem do `folha_id`), então os totais dele são acertados aqui, depois
    // de somar tudo — mesma instrução, só que em dois momentos.
    // Etapa 198: totais finais e auditoria entram juntos na consolidação (ver
    // abaixo, depois da reconciliação) — assim a auditoria cobre o conjunto
    // final de itens, e não um retrato do meio do caminho.

    // Reconciliação do conjunto de itens. O recálculo precisa significar "o
    // conteúdo da folha é exatamente este conjunto", não "insere/atualiza o que
    // eu calculei": o cabeçalho é refeito só com colaboradores `status='ativo'`,
    // mas o upsert acima nunca apaga linha. Quem é desligado depois do primeiro
    // cálculo deixa um item órfão, SUM(folha_itens) passa a divergir do
    // cabeçalho e `fechar-folha` devolve 422 INTEGRITY_MISMATCH_CROSS — a
    // competência trava, porque recalcular é justamente quem cria o órfão.
    // Apaga DEPOIS do upsert: apagar antes deixaria a folha sem item nenhum se
    // o upsert falhasse.
    // `calculados` é alimentado por `gravarItens` (o array `itens` é esvaziado
    // a cada chunk pela etapa 241, então não dá para derivá-lo do estado final).
    const existentes: Array<{ colaborador_id: string; status_pagamento: string | null }> = [];
    for (let offset = 0; ; offset += CHUNK_SIZE) {
      const { data: pagina, error: itemReadError } = await db
        .from('folha_itens')
        .select('colaborador_id, status_pagamento')
        .eq('folha_id', folha.id)
        .order('colaborador_id', { ascending: true })
        .range(offset, offset + CHUNK_SIZE - 1);
      if (itemReadError) throw itemReadError;
      if (!pagina || pagina.length === 0) break;
      existentes.push(...pagina);
      if (pagina.length < CHUNK_SIZE) break;
    }

    const aRemover = existentes.filter((r) => !calculados.has(r.colaborador_id));
    // Trava obrigatória: apagar item já pago destruiria prova de pagamento.
    const pagos = aRemover.filter((r) => r.status_pagamento === 'pago');
    if (pagos.length > 0) {
      await failIdempotency(db, idempotencyId);
      return createErrorResponse(
        'Itens já pagos nesta competência não podem sair do recálculo',
        409,
        'PAYROLL_ITEM_PAID',
        pagos.map((r) => ({ field: r.colaborador_id, message: 'item de folha já pago' })),
      );
    }

    let itensRemovidos = 0;
    for (let i = 0; i < aRemover.length; i += CHUNK_SIZE) {
      const lote = aRemover.slice(i, i + CHUNK_SIZE).map((r) => r.colaborador_id);
      const { data: removidos, error: itemDeleteError } = await dbUntyped.rpc('qa198_folha_itens', {
        p_folha_id: folha.id,
        p_itens: [],
        p_remover: lote,
      });
      if (itemDeleteError) throw itemDeleteError;
      itensRemovidos += Number((removidos as { removidos?: number } | null)?.removidos ?? 0);
    }

    // Snapshot canônico dos totais + contagem de itens → SHA-256 (integridade financeira não-repudiável).
    // Permite verificação posterior: qualquer alteração no cálculo produz hash diferente.
    const integritySnapshot = {
      empresa_id,
      competencia,
      tipo: PAYROLL_TYPE,
      total_colaboradores: totalColabs,
      itens_count: totalItens,
      totais,
    };
    const integrityHash = await computeIntegrityHash(integritySnapshot);

    // Auditoria detalhada (financeira + idempotência + integridade) — etapa
    // 198: vai junto com os totais finais numa transação só. Se a auditoria
    // falhar, os totais e a marca de "gravação completa" desfazem junto, em vez
    // de deixar a folha calculada sem registro de quem calculou.
    const { error: consolidarError } = await dbUntyped.rpc('qa198_folha_consolidar', {
      p_folha_id: folha.id,
      p_totais: {
        bruto: totais.bruto,
        descontos: totais.descontos,
        liquido: totais.liquido,
        fgts: totais.fgts,
      },
      p_total_colaboradores: totalColabs,
      p_itens_removidos: itensRemovidos,
      p_user_id: userId,
      p_auditoria: {
        empresa_id,
        competencia,
        total_colaboradores: totalColabs,
        itens_count: totalItens,
        idempotency_id: idempotencyId ?? null,
        integrity_hash: integrityHash,
        integrity_alg: 'sha256-canonical',
        calculated_at: new Date().toISOString(),
        ...Object.fromEntries(Object.entries(totais).map(([k, v]) => [`total_${k}`, v])),
      },
    });
    if (consolidarError) throw consolidarError;


    // Etapa 241 (ER-22): a resposta devolvia a folha inteira (`itens`) e o
    // registro de idempotência guardava uma cópia completa dela
    // (`idempotency_keys.response_body` na casa dos MB). Agora vem um resumo
    // com os mesmos totais e a contagem; quem precisa dos itens lê
    // `folha_itens` pela API paginada. Nenhum consumidor em `src/` lia `itens`.
    const responseBody = {
      success: true,
      folha_id: folha.id,
      competencia,
      total_colaboradores: totalColabs,
      total_itens: totalItens,
      integrity_hash: integrityHash,
      integrity_alg: 'sha256-canonical',
      totais_por_rubrica: totais,
      ...Object.fromEntries(Object.entries(totais).map(([k, v]) => [`total_${k}`, v])),
    };


    await completeIdempotency(db, idempotencyId, 200, responseBody);

    return new Response(JSON.stringify(responseBody), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    // A conferência das tabelas roda antes da reserva de idempotência: nada a liberar.
    const semTabela = respostaTabelaAusente(error, req);
    if (semTabela) return semTabela;
    try { captureException(error, { fn: 'calcular-folha' }); } catch { /* noop */ }
    if (admin && idempotencyId) {
      try { await failIdempotency(admin, idempotencyId); } catch { /* noop */ }
    }
    return createErrorResponse('Erro interno no cálculo de folha', 500, 'INTERNAL_SERVER_ERROR');
  }
}

if (import.meta.main) Deno.serve(handler);
