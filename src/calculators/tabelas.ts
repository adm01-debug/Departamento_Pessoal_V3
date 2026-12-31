// Tabelas da folha na tela.
//
// Os números legais (salário mínimo, INSS, IRRF, salário-família, PLR,
// seguro-desemprego e divisor da hora) NÃO ficam aqui: vêm da fonte única por
// vigência, com a norma ao lado de cada valor, em
// `supabase/functions/_shared/tabelasLegais.ts`. A Edge lê o mesmo arquivo.
import {
  SALARIO_MINIMO,
  tabelaInss,
  tabelaIrrf,
  tabelaPlr,
  tabelaSalarioFamilia,
  salarioMinimo,
} from '../../supabase/functions/_shared/tabelasLegais';

export {
  avisoProvisorio,
  conferirTabelas,
  divisorDaHora,
  divisoresDoMes,
  dobraForaDoInss,
  divisorSemDia,
  lerDivisores,
  lerJornadas,
  jornadaPadrao,
  pesoDaHora,
  salarioMinimo,
  tabelaPlr,
  tabelaSalarioFamilia,
  TabelaLegalAusenteError,
} from '../../supabase/functions/_shared/tabelasLegais';
export type { DivisorPorData, JornadaPorData, Referencia } from '../../supabase/functions/_shared/tabelasLegais';

/** Mínimo por ano, para quem precisa do último conhecido (piso do cadastro). */
export const SALARIO_MINIMO_POR_ANO: Record<string, number> = Object.fromEntries(
  SALARIO_MINIMO.flatMap((v) => (v.valor === null ? [] : [[v.de.slice(0, 4), v.valor]]))
);

// Atalhos do exercício de 2026, derivados da fonte única.
export const SALARIO_MINIMO_2026 = salarioMinimo(2026);
export const { faixas: FAIXAS_INSS_2026, teto: TETO_INSS_2026 } = tabelaInss(2026);
export const {
  faixas: FAIXAS_IRRF_2026,
  simplificado: DEDUCAO_SIMPLIFICADA_IRRF_2026,
  dependente: DEDUCAO_DEPENDENTE_IRRF,
} = tabelaIrrf(2026);
export const { limite: SALARIO_FAMILIA_TETO, cota: SALARIO_FAMILIA_VALOR } = tabelaSalarioFamilia(2026);
export const FAIXAS_PLR_2026 = tabelaPlr(2026);

export const ALIQUOTA_FGTS = 0.08;

export const VA_VR_MAX_DESCONTO_PAT = 0.2; // 20% do valor do benefício se for PAT
export const ENCARGOS_PADRAO = {
  inssPatronal: 0.2,
  rat: 0.03,
  terceiros: 0.058,
  fgts: 0.08,
};

// Encargos patronais incidentes sobre a provisão de férias e 13º, por regime
// tributário da empresa (coluna `empresas.regime_tributario`).
//  - Simples Nacional: a CPP (INSS patronal) e as contribuições de Terceiros
//    estão embutidas no DAS (LC 123/2006, art. 13, §3º) — sobre a folha incide
//    apenas o FGTS. Exceção do Anexo IV (art. 18, §5º-C): CPP e RAT/FAP são
//    recolhidos fora do DAS; Terceiros seguem dispensados.
//  - Lucro Real/Presumido, MEI e regime ausente/desconhecido: alíquota cheia.
//    Na dúvida o sistema não subestima o passivo provisionado.
// Espelhado manualmente em supabase/functions/calcular-provisoes/index.ts
// (edge não pode importar de src/).
export const ALIQUOTA_ENCARGOS_PROVISAO = {
  padrao: ENCARGOS_PADRAO.inssPatronal + ENCARGOS_PADRAO.rat + ENCARGOS_PADRAO.terceiros + ENCARGOS_PADRAO.fgts,
  simplesNacional: ENCARGOS_PADRAO.fgts,
  simplesAnexoIV: ENCARGOS_PADRAO.inssPatronal + ENCARGOS_PADRAO.rat + ENCARGOS_PADRAO.fgts,
};

/**
 * Alíquota de encargos patronais da provisão para o regime informado.
 * `regime` e `simplesAnexo` chegam crus do banco (enum/texto), por isso aceitam
 * nulo: qualquer valor fora de `simples_nacional` mantém a alíquota cheia.
 */
export function aliquotaEncargosProvisao(regime: string | null | undefined, simplesAnexo?: string | null): number {
  if (regime !== 'simples_nacional') return ALIQUOTA_ENCARGOS_PROVISAO.padrao;
  if (simplesAnexo === 'IV') return ALIQUOTA_ENCARGOS_PROVISAO.simplesAnexoIV;
  // Anexo ausente = anexo desconhecido. `empresas.simples_anexo` é nullable e a
  // tela permite salvar sem ele, então reduzir aqui subestimaria o passivo de
  // uma empresa do Anexo IV mal cadastrada.
  if (!simplesAnexo) return ALIQUOTA_ENCARGOS_PROVISAO.padrao;
  return ALIQUOTA_ENCARGOS_PROVISAO.simplesNacional;
}
