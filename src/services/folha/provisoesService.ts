import { supabase } from '@/integrations/supabase/client';

/**
 * Serviço de provisões mensais de folha (13º salário e férias + encargos).
 *
 * A tabela viva é `provisoes_mensais`: uma linha por colaborador e por TIPO
 * (`ferias` | `13_salario`), com `competencia` em date e os encargos separados
 * em INSS e FGTS. `provisoes_folha` é a tabela antiga -- nenhum caminho da
 * aplicação escreve nela desde que `replace_monthly_provisions` virou o
 * escritor canônico, então uma tela que a lesse mostraria vazio para sempre.
 *
 * Gravar: a escrita não é feita por aqui. `calcular-provisoes` monta o lote e
 * chama a RPC `replace_monthly_provisions`, que valida tenant, trava por
 * empresa/competência, audita e troca o mês de forma atômica.
 *
 * Regra contábil (CPC 25 / CLT):
 *  - 13º salário: 1/12 do salário base por mês trabalhado.
 *  - Férias: 1/12 do salário base acrescido do terço constitucional (Art. 7º, XVII CF).
 *  - Encargos: INSS patronal + RAT/FAP + Terceiros sobre a provisão, mais FGTS.
 */

/** Alíquota agregada de encargos patronais sobre provisões (INSS 20% + Terceiros 5,8% + RAT 1% + FGTS 8%). */
export const ALIQUOTA_ENCARGOS_PROVISAO = 0.348;

/** Alíquota de FGTS sobre a provisão. */
const ALIQUOTA_FGTS = 0.08;

/** Terço constitucional de férias. */
const TERCO_CONSTITUCIONAL = 1 / 3;

/** Linha exibida na tela: um colaborador da competência com os dois tipos consolidados. */
export interface ProvisaoListada {
  id: string;
  colaborador_id: string;
  colaborador_nome: string;
  competencia: string;
  valor_13_salario: number;
  valor_ferias: number;
  encargos_provisao: number;
  valor_total: number;
}

export interface ProvisaoCalculada {
  empresa_id: string;
  colaborador_id: string;
  competencia: string;
  valor_13_salario: number;
  valor_ferias: number;
  encargos_provisao: number;
  valor_total: number;
}

/** Linha crua de `provisoes_mensais`, restrita às colunas que a tela usa. */
interface LinhaProvisaoMensal {
  id: string;
  colaborador_id: string;
  competencia: string;
  tipo: string;
  valor_principal: number | null;
  encargos_inss: number | null;
  encargos_fgts: number | null;
  total: number | null;
}

/** Arredonda para 2 casas evitando erro de ponto flutuante binário. */
function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * `provisoes_mensais.competencia` é date ('YYYY-MM-01'), mas a tela e o payload
 * da edge function `calcular-provisoes` usam 'YYYY-MM'. Cada lado converte aqui.
 */
function competenciaParaData(competencia: string): string {
  return competencia.length === 7 ? `${competencia}-01` : competencia;
}

/** Só o dia 1 interessa: a competência da folha é mensal. */
function competenciaParaMes(competencia: string): string {
  return competencia.slice(0, 7);
}

export function calcularProvisaoColaborador(
  salarioBase: number
): Pick<ProvisaoCalculada, 'valor_13_salario' | 'valor_ferias' | 'encargos_provisao' | 'valor_total'> {
  const base = Number.isFinite(salarioBase) && salarioBase > 0 ? salarioBase : 0;

  const valor13 = round2(base / 12);
  const valorFerias = round2((base / 12) * (1 + TERCO_CONSTITUCIONAL));
  const encargos = round2((valor13 + valorFerias) * ALIQUOTA_ENCARGOS_PROVISAO);

  return {
    valor_13_salario: valor13,
    valor_ferias: valorFerias,
    encargos_provisao: encargos,
    valor_total: round2(valor13 + valorFerias + encargos),
  };
}

/** Encargos sobre uma provisão: INSS+FAP+Terceiros de um lado, FGTS do outro. */
export function separarEncargos(valorPrincipal: number): { inss: number; fgts: number } {
  const bruto = Number.isFinite(valorPrincipal) && valorPrincipal > 0 ? valorPrincipal : 0;
  return {
    inss: round2(bruto * (ALIQUOTA_ENCARGOS_PROVISAO - ALIQUOTA_FGTS)),
    fgts: round2(bruto * ALIQUOTA_FGTS),
  };
}

/**
 * Consolida as linhas por colaborador: `provisoes_mensais` guarda uma linha para
 * `ferias` e outra para `13_salario`, e a tela mostra as duas na mesma linha.
 */
export function consolidarPorColaborador(
  linhas: LinhaProvisaoMensal[],
  nomes: Map<string, string>
): ProvisaoListada[] {
  const porColaborador = new Map<string, ProvisaoListada>();

  for (const l of linhas) {
    const colaboradorId = String(l.colaborador_id);
    const atual =
      porColaborador.get(colaboradorId) ??
      ({
        id: String(l.id),
        colaborador_id: colaboradorId,
        colaborador_nome: nomes.get(colaboradorId) || 'Colaborador não identificado',
        competencia: String(l.competencia).slice(0, 7),
        valor_13_salario: 0,
        valor_ferias: 0,
        encargos_provisao: 0,
        valor_total: 0,
      } satisfies ProvisaoListada);

    const principal = Number(l.valor_principal ?? 0);
    if (l.tipo === '13_salario') atual.valor_13_salario = round2(atual.valor_13_salario + principal);
    else if (l.tipo === 'ferias') atual.valor_ferias = round2(atual.valor_ferias + principal);
    atual.encargos_provisao = round2(
      atual.encargos_provisao + Number(l.encargos_inss ?? 0) + Number(l.encargos_fgts ?? 0)
    );
    // `total` é a fonte da verdade (trigger soma principal + encargos); recalculado
    // só quando o banco ainda não o preencheu.
    atual.valor_total = round2(
      atual.valor_total + Number(l.total ?? principal + Number(l.encargos_inss ?? 0) + Number(l.encargos_fgts ?? 0))
    );
    porColaborador.set(colaboradorId, atual);
  }

  return [...porColaborador.values()].sort((a, b) =>
    a.colaborador_nome.localeCompare(b.colaborador_nome, 'pt-BR')
  );
}

export const provisoesService = {
  /**
   * Lê as provisões já persistidas da competência e resolve o nome do colaborador.
   * O nome não está em `provisoes_mensais`: vem da RPC `rpc_colaboradores_rh`, a mesma
   * fonte usada no cálculo, para não depender de join sob RLS.
   */
  async listarProvisoes(empresaId: string, competencia: string): Promise<ProvisaoListada[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!competencia) throw new Error('competência obrigatória');

    const { data: linhas, error } = await supabase
      .from('provisoes_mensais')
      .select('id, colaborador_id, competencia, tipo, valor_principal, encargos_inss, encargos_fgts, total')
      .eq('empresa_id', empresaId)
      .eq('competencia', competenciaParaData(competencia));
    if (error) throw error;
    if (!linhas || linhas.length === 0) return [];

    const { data: rh, error: rhError } = await supabase.rpc('rpc_colaboradores_rh', {
      _empresa_id: empresaId,
    });
    if (rhError) throw rhError;

    const nomes = new Map<string, string>();
    for (const c of (rh ?? []) as Array<Record<string, unknown>>) {
      if (c.id) nomes.set(String(c.id), String(c.nome_completo ?? c.nome ?? ''));
    }

    return consolidarPorColaborador(linhas as LinhaProvisaoMensal[], nomes);
  },

  /**
   * Manda o motor de folha recalcular e gravar as provisões da competência.
   *
   * A gravação é da RPC `replace_monthly_provisions` (dentro da edge function
   * `calcular-provisoes`), não desta camada: ela valida o tenant, trava por
   * empresa/competência e audita. Chamar a RPC direto do navegador burlaria o
   * hash de auditoria que a edge monta a partir do cálculo.
   *
   * Retorna `undefined` quando a function responde sem sucesso, para a tela
   * distinguir "nada a recalcular" de "recalculado".
   */
  async calcularProvisoesMensais(empresaId: string, competencia: string): Promise<true | undefined> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!competencia) throw new Error('competência obrigatória');

    const { data, error } = await supabase.functions.invoke('calcular-provisoes', {
      body: { empresa_id: empresaId, competencia: competenciaParaMes(competencia) },
    });
    if (error) throw error;
    if (!data || data.success === false) return undefined;
    return true;
  },
};

/** Soma as colunas da competência para o rodapé contábil da tela. */
export function totalizarProvisoes(linhas: ProvisaoListada[]): {
  valor_13_salario: number;
  valor_ferias: number;
  encargos_provisao: number;
  valor_total: number;
} {
  return linhas.reduce(
    (acc, l) => ({
      valor_13_salario: round2(acc.valor_13_salario + l.valor_13_salario),
      valor_ferias: round2(acc.valor_ferias + l.valor_ferias),
      encargos_provisao: round2(acc.encargos_provisao + l.encargos_provisao),
      valor_total: round2(acc.valor_total + l.valor_total),
    }),
    { valor_13_salario: 0, valor_ferias: 0, encargos_provisao: 0, valor_total: 0 }
  );
}