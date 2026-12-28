/**
 * folha-paga-0020. A edge `calcular-13-salario` valida o corpo com Zod em
 * snake_case (`colaborador_id`, `empresa_id`, `competencia`, `parcela`,
 * `salario_base`...). O hook mandava camelCase e sem `empresa_id`, então TODA
 * simulação respondia 400 — o simulador nunca funcionou de verdade.
 *
 * `colaboradorId: 'simulacao'` (usado pelo diálogo de simulação) vira um UUID
 * derivado estável: a edge exige `uuid()` e a simulação não pode inventar um
 * colaborador nem gravar em nome de alguém real.
 */
const UUID_SIMULACAO = '00000000-0000-4000-8000-000000000000';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Dados13SalarioEntrada {
  colaboradorId: string;
  salario: number;
  mediaVariaveis: number;
  dataAdmissao: string;
  anoReferencia: number;
  parcela: 1 | 2 | 'integral';
  mesesAfastamento: number;
  dependentesIRRF: number;
  pensaoAlimenticia: number;
  /** Omitido: a edge desconta metade do valor de hoje. */
  primeiraParcelaPaga?: number;
}

export function montarPayload13Salario(d: Dados13SalarioEntrada, empresaId?: string | null): Record<string, unknown> {
  const colaboradorOk = UUID_REGEX.test(d.colaboradorId);
  return {
    colaborador_id: colaboradorOk ? d.colaboradorId : UUID_SIMULACAO,
    // A edge exige empresa_id; quando a tela não informa (simulação) usamos o
    // mesmo UUID derivado, que nunca corresponde a uma empresa real.
    empresa_id: empresaId && UUID_REGEX.test(empresaId) ? empresaId : UUID_SIMULACAO,
    competencia: `${d.anoReferencia}-12`,
    parcela: d.parcela === 'integral' ? 'integral' : String(d.parcela),
    salario_base: d.salario,
    media_variaveis: d.mediaVariaveis,
    data_admissao: d.dataAdmissao,
    // A tela só conhece a contagem anual de afastamento; a edge tira um avo a
    // cada 30 dias.
    dias_afastamento_ano: Math.max(0, Math.round(d.mesesAfastamento * 30)),
    dependentes_irrf: d.dependentesIRRF,
    pensao_alimenticia: d.pensaoAlimenticia,
    ...(d.primeiraParcelaPaga === undefined ? {} : { primeira_parcela_paga: d.primeiraParcelaPaga }),
  };
}
