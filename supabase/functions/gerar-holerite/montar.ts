/**
 * Monta o documento do holerite a partir do que a folha JÁ GRAVOU:
 * `folha_itens` (+ `detalhes.detalheEventos`) e, quando existir, o espelho
 * `holerites` escrito pelo motor em `supabase/functions/calcular-folha`.
 *
 * O holerite é documento entregue ao colaborador: tem de reproduzir o que a
 * folha calculou e pagou. Recalcular aqui criava um segundo motor, com outra
 * base (sem eventos variáveis) e outro arredondamento. Esta função não calcula
 * nada — só traduz o resultado persistido.
 */

import { avisoProvisorio } from '../_shared/tabelasLegais.ts';

export type EventoPersistido = {
  codigo?: string | null;
  descricao?: string | null;
  tipo?: string | null;
  valor?: number | null;
};

export type ItemFolhaPersistido = {
  salario_base?: number | null;
  total_proventos?: number | null;
  total_descontos?: number | null;
  total_liquido?: number | null;
  inss_mes?: number | null;
  irrf_mes?: number | null;
  fgts_mes?: number | null;
  detalhes?: {
    detalheEventos?: EventoPersistido[] | null;
    /** Tabelas que estavam valendo provisoriamente quando a folha foi calculada. */
    tabelas_provisorias?: string[] | null;
  } | null;
};

/**
 * Aviso que o holerite leva quando a folha usou tabela provisória. Vem do item
 * gravado, não do cálculo: o documento mostra o que a folha pagou.
 */
export function avisoDoItem(item: ItemFolhaPersistido): string | null {
  const tabelas = item.detalhes?.tabelas_provisorias ?? [];
  return tabelas.length > 0 ? avisoProvisorio(tabelas) : null;
}

/** Espelho `holerites` do motor canônico: retrato do documento no cálculo. */
export type EspelhoHolerite = {
  colaborador_nome?: string | null;
  colaborador_cpf?: string | null;
  colaborador_cargo?: string | null;
  colaborador_departamento?: string | null;
  salario_base?: number | null;
  total_proventos?: number | null;
  total_descontos?: number | null;
  liquido?: number | null;
  base_inss?: number | null;
  base_irrf?: number | null;
  base_fgts?: number | null;
  valor_inss?: number | null;
  valor_irrf?: number | null;
  valor_fgts?: number | null;
};

export function arredondar2(valor: number): number {
  return Number(valor.toFixed(2));
}

export type LinhaHolerite = { codigo: string; descricao: string; referencia: number | null; valor: number };

export type DocumentoHolerite = {
  proventos: LinhaHolerite[];
  descontos: LinhaHolerite[];
  totais: {
    totalProventos: number;
    totalDescontos: number;
    liquido: number;
    fgts: number;
    baseINSS: number;
    baseIRRF: number;
    baseFGTS: number;
  };
};

function positivo(valor: number | null | undefined): number | null {
  const n = Number(valor ?? 0);
  return Number.isFinite(n) && n > 0 ? arredondar2(n) : null;
}

/** O espelho é a fonte preferencial; o item cobre folhas calculadas antes de ele existir. */
function escolher(espelho: number | null | undefined, item: number | null | undefined): number {
  return positivo(espelho) ?? arredondar2(Number(item ?? 0));
}

/** Rubrica de salário base: '1000' no motor atual, '001' nas folhas legadas. */
const CODIGOS_SALARIO_BASE = new Set(['1000', '001']);

export function montarHolerite(
  item: ItemFolhaPersistido,
  espelho?: EspelhoHolerite | null,
  /** Dias distintos com marcação na competência (diasTrabalhados.ts). */
  diasComMarcacao?: number | null,
): DocumentoHolerite {
  const eventos = (item.detalhes?.detalheEventos ?? []).filter((e) => Number(e.valor ?? 0) > 0);
  const referenciaSalario = Number(diasComMarcacao) > 0 ? Math.trunc(Number(diasComMarcacao)) : null;

  const paraLinha = (e: EventoPersistido, tipo: 'provento' | 'desconto'): LinhaHolerite => ({
    codigo: e.codigo || (tipo === 'provento' ? '001' : '5018'),
    descricao: e.descricao || (tipo === 'provento' ? 'Provento' : 'Desconto'),
    // Referência do holerite é dia, não batida: quatro batidas no mesmo dia
    // contavam quatro dias (folha-paga-0335). Só o salário base carrega a
    // referência; as demais rubricas são valor (horas, % ou cota).
    referencia: CODIGOS_SALARIO_BASE.has(e.codigo ?? '') ? referenciaSalario : null,
    valor: arredondar2(Number(e.valor ?? 0)),
  });

  const proventos = eventos.filter((e) => (e.tipo ?? 'provento') === 'provento').map((e) => paraLinha(e, 'provento'));
  const descontos = eventos.filter((e) => e.tipo === 'desconto').map((e) => paraLinha(e, 'desconto'));

  const totalProventos = escolher(espelho?.total_proventos, item.total_proventos);
  const totalDescontos = escolher(espelho?.total_descontos, item.total_descontos);
  const liquido = escolher(espelho?.liquido, item.total_liquido) || arredondar2(totalProventos - totalDescontos);
  const inss = escolher(espelho?.valor_inss, item.inss_mes);

  // O FGTS não é desconto do colaborador: vem do resultado gravado, nunca da
  // soma da lista de descontos.
  const fgts = escolher(espelho?.valor_fgts, item.fgts_mes);

  const salarioBase = escolher(espelho?.salario_base, item.salario_base);
  const basePadrao = salarioBase > 0 ? salarioBase : totalProventos;
  const baseINSS = positivo(espelho?.base_inss) ?? basePadrao;
  const baseFGTS = positivo(espelho?.base_fgts) ?? basePadrao;
  // Bases legais: IRRF incide sobre a base tributável já líquida do INSS.
  const baseIRRF = positivo(espelho?.base_irrf) ?? arredondar2(Math.max(0, baseINSS - inss));

  return {
    proventos: proventos.length
      ? proventos
      : [{ codigo: '001', descricao: 'Total de Proventos', referencia: null, valor: totalProventos }],
    descontos: descontos.length
      ? descontos
      : totalDescontos > 0
        ? [{ codigo: '5999', descricao: 'Total de Descontos', referencia: null, valor: totalDescontos }]
        : [],
    totais: { totalProventos, totalDescontos, liquido, fgts, baseINSS, baseIRRF, baseFGTS },
  };
}

/** Compatibilidade: chamadas sem espelho (folha anterior à tabela `holerites`). */
export function montarHoleriteDoItem(
  item: ItemFolhaPersistido,
  diasComMarcacao?: number | null,
): DocumentoHolerite {
  return montarHolerite(item, null, diasComMarcacao);
}