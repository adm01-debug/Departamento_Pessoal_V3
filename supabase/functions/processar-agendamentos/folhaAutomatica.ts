// E-FLX-26b — a folha automatica prometida na tela de Parametros de Folha.
//
// `src/components/settings/InlineTabs.tsx` (FolhaConfigTab) grava tres
// parametros por empresa em `parametros_sistema`:
//   folha.dia_fechamento      (1..28)  -> dia do mes em que a folha fecha
//   folha.dia_pagamento       (1..28)  -> dia em que o salario e pago
//   folha.calculo_automatico  (bool)   -> se a folha fecha sozinha
// Ate aqui ninguem lia nenhum deles: o checkbox "calculo automatico" nao tinha
// efeito nenhum. Este modulo e o consumidor.
//
// O que ele NAO faz: nao calcula nada. A chamada do motor (`calcular-folha`)
// exige JWT de um RH/admin com CSRF — um cron de servico nao tem como provar
// isso em nome de um usuario, e fabricar a prova seria forjar identidade. O que
// o cron faz e abrir a folha do mes e MARCA-LA para calculo (`alerta_calculo`),
// deixando o botao de calcular da tela em destaque. Fechar e pagar continuam
// atos humanos, com a data de pagamento ja preenchida a partir do parametro.

export interface ParametrosFolha {
  diaFechamento: number;
  diaPagamento: number;
  calculoAutomatico: boolean;
}

export const PARAMETROS_PADRAO: ParametrosFolha = {
  diaFechamento: 25,
  diaPagamento: 5,
  calculoAutomatico: true,
};

const DIA_PADRAO_FECHAMENTO = PARAMETROS_PADRAO.diaFechamento;
const DIA_PADRAO_PAGAMENTO = PARAMETROS_PADRAO.diaPagamento;

/** Dia do mes limitado a 1..28 (28 existe em fevereiro de qualquer ano). */
export function normalizarDia(valor: unknown, padrao: number): number {
  const n = Number.parseInt(String(valor ?? ''), 10);
  if (!Number.isFinite(n) || n < 1 || n > 28) return padrao;
  return n;
}

/** Os mesmos defaults da tela: 25, 5 e ligado. */
export function lerParametrosFolha(linhas: readonly { nome: string; valor: string | null }[]): ParametrosFolha {
  const mapa = new Map(linhas.map((l) => [l.nome, l.valor]));
  const calculo = mapa.get('folha.calculo_automatico');
  return {
    diaFechamento: normalizarDia(mapa.get('folha.dia_fechamento'), DIA_PADRAO_FECHAMENTO),
    diaPagamento: normalizarDia(mapa.get('folha.dia_pagamento'), DIA_PADRAO_PAGAMENTO),
    calculoAutomatico: calculo === undefined || calculo === null ? true : calculo.trim().toLowerCase() !== 'false',
  };
}

/** Competencia (AAAA-MM) do mes corrente no fuso de Brasilia. */
export function competenciaDe(agora: Date, timeZone = 'America/Sao_Paulo'): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(agora);
  const ano = partes.find((p) => p.type === 'year')?.value ?? '1970';
  const mes = partes.find((p) => p.type === 'month')?.value ?? '01';
  return `${ano}-${mes}`;
}

/** Dia do mes corrente no fuso de Brasilia (1..31). */
export function diaDoMes(agora: Date, timeZone = 'America/Sao_Paulo'): number {
  const partes = new Intl.DateTimeFormat('en-CA', { timeZone, day: '2-digit' }).formatToParts(agora);
  return Number.parseInt(partes.find((p) => p.type === 'day')?.value ?? '1', 10);
}

function competenciaSeguinte(competencia: string): string {
  const [ano, mes] = competencia.split('-').map(Number);
  return mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, '0')}`;
}

/**
 * Data de pagamento da competencia: dia configurado no mes SEGUINTE ao da
 * competencia (a competencia 2026-11 e paga em 05/12). Se o dia configurado
 * cair em um dia que nao existe no mes, usa o ultimo dia do mes.
 */
export function dataPagamentoDa(competencia: string, diaPagamento: number): string {
  const [ano, mes] = competenciaSeguinte(competencia).split('-').map(Number);
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const dia = Math.min(diaPagamento, ultimoDia);
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export interface FolhaEmpresa {
  empresa_id: string;
  empresa_nome: string | null;
  competencia: string;
  criada: boolean;
  marcada_para_calculo: boolean;
  data_pagamento: string;
  motivo?: string;
}

export interface EmpresaParaFolha {
  empresa_id: string;
  empresa_nome: string | null;
  dia_fechamento: string | null;
  dia_pagamento: string | null;
  calculo_automatico: string | null;
}

/** Dublê estrutural do client Supabase: só o que o fluxo de folha usa. */
export interface SupabaseLike {
  from: (tabela: string) => unknown;
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
}

/** Cadeia PostgREST mínima usada aqui (o client real não é atribuível a ela). */
type QueryChain = {
  select: (cols?: string) => QueryChain;
  eq: (col: string, val: unknown) => QueryChain;
  maybeSingle: () => Promise<{ data: Record<string, unknown> | null; error: { message: string } | null }>;
  insert: (payload: Record<string, unknown>) => {
    select: (cols?: string) => {
      single: () => Promise<{ data: { id?: string } | null; error: { message: string } | null }>;
    };
  };
  update: (payload: Record<string, unknown>) => {
    eq: (col: string, val: unknown) => {
      eq: (col: string, val: unknown) => Promise<{ error: { message: string } | null }>;
    };
  };
};

const tabela = (supabase: SupabaseLike, nome: string) => supabase.from(nome) as QueryChain;

/**
 * Para cada empresa ativa com calculo automatico ligado cujo dia de fechamento
 * ja chegou: garante a folha mensal da competencia (cria se nao existir) e a
 * marca para calculo via `alerta_calculo`. Idempotente — rodar varias vezes no
 * mesmo dia nao cria folha duplicada nem repete o alerta.
 */
export async function processarFolhaAutomatica(
  supabase: SupabaseLike,
  agora: Date = new Date(),
): Promise<FolhaEmpresa[]> {
  const competencia = competenciaDe(agora);
  const hoje = diaDoMes(agora);

  const { data: empresas, error } = await supabase.rpc('empresas_folha_automatica', { p_competencia: competencia });
  if (error) throw new Error(`empresas_folha_automatica falhou: ${error.message}`);

  const resultados: FolhaEmpresa[] = [];

  for (const empresa of (empresas ?? []) as EmpresaParaFolha[]) {
    const params = lerParametrosFolha([
      { nome: 'folha.dia_fechamento', valor: empresa.dia_fechamento },
      { nome: 'folha.dia_pagamento', valor: empresa.dia_pagamento },
      { nome: 'folha.calculo_automatico', valor: empresa.calculo_automatico },
    ]);
    const dataPagamento = dataPagamentoDa(competencia, params.diaPagamento);
    const base: FolhaEmpresa = {
      empresa_id: empresa.empresa_id,
      empresa_nome: empresa.empresa_nome,
      competencia,
      criada: false,
      marcada_para_calculo: false,
      data_pagamento: dataPagamento,
    };

    if (!params.calculoAutomatico) {
      resultados.push({ ...base, motivo: 'calculo_automatico_desligado' });
      continue;
    }
    if (hoje < params.diaFechamento) {
      resultados.push({ ...base, motivo: `aguardando_dia_${params.diaFechamento}` });
      continue;
    }

    const { data: existente, error: buscarErr } = await tabela(supabase, 'folhas_pagamento')
      .select('id, status, alerta_calculo')
      .eq('empresa_id', empresa.empresa_id)
      .eq('competencia', competencia)
      .eq('tipo', 'mensal')
      .maybeSingle();
    if (buscarErr) {
      resultados.push({ ...base, motivo: `erro_consulta: ${buscarErr.message}` });
      continue;
    }

    let folhaId = existente?.id as string | undefined;
    const status = (existente?.status as string | undefined) ?? 'aberta';

    if (status !== 'aberta') {
      // Folha ja calculada/fechada/paga: nada a fazer, e recalcular seria proibido.
      resultados.push({ ...base, motivo: `status_${status}` });
      continue;
    }

    if (!folhaId) {
      const { data: nova, error: criarErr } = await tabela(supabase, 'folhas_pagamento')
        .insert({
          empresa_id: empresa.empresa_id,
          competencia,
          tipo: 'mensal',
          status: 'aberta',
          data_pagamento: dataPagamento,
          observacoes: 'Folha aberta automaticamente no dia de fechamento configurado.',
        })
        .select('id')
        .single();
      if (criarErr) {
        resultados.push({ ...base, motivo: `erro_criacao: ${criarErr.message}` });
        continue;
      }
      folhaId = nova?.id;
      base.criada = true;
    }

    if (!existente?.alerta_calculo) {
      const { error: marcarErr } = await tabela(supabase, 'folhas_pagamento')
        .update({
          alerta_calculo: {
            origem: 'calculo_automatico',
            mensagem: `Dia de fechamento (${params.diaFechamento}) atingido: calcule a folha de ${competencia}.`,
            criado_em: agora.toISOString(),
          },
          data_pagamento: dataPagamento,
        })
        .eq('id', folhaId)
        .eq('status', 'aberta');
      if (marcarErr) {
        resultados.push({ ...base, motivo: `erro_marcacao: ${marcarErr.message}` });
        continue;
      }
      base.marcada_para_calculo = true;
    }

    resultados.push(base);
  }

  return resultados;
}

