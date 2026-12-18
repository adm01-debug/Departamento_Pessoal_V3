import { supabase } from '@/integrations/supabase/client';

/**
 * Serviço de provisões mensais de folha (13º salário e férias + encargos).
 *
 * Regra contábil (CPC 25 / CLT):
 *  - 13º salário: 1/12 do salário base por mês trabalhado.
 *  - Férias: 1/12 do salário base acrescido do terço constitucional (Art. 7º, XVII CF).
 *  - Encargos: INSS patronal + RAT/FAP + Terceiros + FGTS incidentes sobre a provisão.
 */

/** Alíquota agregada de encargos patronais sobre provisões (INSS 20% + Terceiros 5,8% + RAT 1% + FGTS 8%). */
export const ALIQUOTA_ENCARGOS_PROVISAO = 0.348;

/** Terço constitucional de férias. */
const TERCO_CONSTITUCIONAL = 1 / 3;

/** Linha de `provisoes_folha` já com o nome do colaborador resolvido para a tela. */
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

/** Arredonda para 2 casas evitando erro de ponto flutuante binário. */
function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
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

export const provisoesService = {
  /**
   * Lê as provisões já persistidas da competência e resolve o nome do colaborador.
   * O nome não está em `provisoes_folha`: vem da RPC `rpc_colaboradores_rh`, a mesma
   * fonte usada no cálculo, para não depender de join sob RLS.
   */
  async listarProvisoes(empresaId: string, competencia: string): Promise<ProvisaoListada[]> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!competencia) throw new Error('competência obrigatória');

    const { data: linhas, error } = await supabase
      .from('provisoes_folha')
      .select('id, colaborador_id, competencia, valor_13_salario, valor_ferias, encargos_provisao, valor_total')
      .eq('empresa_id', empresaId)
      .eq('competencia', competencia);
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

    return linhas
      .map((l) => ({
        id: String(l.id),
        colaborador_id: String(l.colaborador_id),
        colaborador_nome: nomes.get(String(l.colaborador_id)) || 'Colaborador não identificado',
        competencia: String(l.competencia),
        valor_13_salario: Number(l.valor_13_salario ?? 0),
        valor_ferias: Number(l.valor_ferias ?? 0),
        encargos_provisao: Number(l.encargos_provisao ?? 0),
        valor_total: Number(l.valor_total ?? 0),
      }))
      .sort((a, b) => a.colaborador_nome.localeCompare(b.colaborador_nome, 'pt-BR'));
  },

  /**
   * Calcula e persiste as provisões de todos os colaboradores ativos da empresa.
   * Retorna `undefined` quando a consulta não retorna registros (falha/erro de leitura)
   * e `true` quando o processamento é concluído.
   */
  async calcularProvisoesMensais(empresaId: string, competencia: string): Promise<true | undefined> {
    if (!empresaId) throw new Error('empresa_id obrigatório para isolamento de tenant');
    if (!competencia) throw new Error('competência obrigatória');

    // Provisao e salario x 1/12 + terco: precisa do valor real.
    const { data: rh, error } = await supabase.rpc('rpc_colaboradores_rh', {
      _empresa_id: empresaId,
    });
    const colaboradores = rh?.filter((c) => c.status === 'ativo');

    if (error) throw error;
    if (!colaboradores) return undefined;

    for (const colaborador of colaboradores as Array<Record<string, unknown>>) {
      const valores = calcularProvisaoColaborador(Number(colaborador.salario_base ?? 0));

      const payload: ProvisaoCalculada = {
        empresa_id: empresaId,
        colaborador_id: String(colaborador.id),
        competencia,
        ...valores,
      };

      const { error: upsertError } = await supabase
        .from('provisoes_folha')
        .upsert(payload, { onConflict: 'empresa_id,colaborador_id,competencia' });

      if (upsertError) throw upsertError;
    }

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
