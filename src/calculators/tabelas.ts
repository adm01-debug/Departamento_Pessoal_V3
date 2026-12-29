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
  salarioMinimo,
  tabelaPlr,
  tabelaSalarioFamilia,
  TabelaLegalAusenteError,
} from '../../supabase/functions/_shared/tabelasLegais';
export type { Referencia } from '../../supabase/functions/_shared/tabelasLegais';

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

<<<<<<< HEAD
export const FAIXAS_INSS_2026 = [
  { limite: 1621.0, aliquota: 0.075 },
  { limite: 2902.84, aliquota: 0.09 },
  { limite: 4354.27, aliquota: 0.12 },
  { limite: 8475.55, aliquota: 0.14 },
];

export const TETO_INSS_2026 = 8475.55;

// Tabela 2025 (Portaria Interministerial MPS/MF nº 6/2025) — espelha
// supabase/functions/_shared/inss.ts. Rescisões/folhas de anos anteriores
// divergiam da edge, que já é year-aware.
export const FAIXAS_INSS_2025 = [
  { limite: 1518.0, aliquota: 0.075 },
  { limite: 2793.88, aliquota: 0.09 },
  { limite: 4190.83, aliquota: 0.12 },
  { limite: 8157.41, aliquota: 0.14 },
];

export const TETO_INSS_2025 = 8157.41;

export const INSS_POR_ANO: Record<number, { faixas: typeof FAIXAS_INSS_2026; teto: number }> = {
  2025: { faixas: FAIXAS_INSS_2025, teto: TETO_INSS_2025 },
  2026: { faixas: FAIXAS_INSS_2026, teto: TETO_INSS_2026 },
  // PROVISÓRIO (decisão do dono em 25/12/2026): tabela de 2026 até sair a portaria
  // MPS/MF de 2027. Ao trocar, recalcular o que foi gerado com competência de 2027.
  2027: { faixas: FAIXAS_INSS_2026, teto: TETO_INSS_2026 },
};

// Tabela mensal vigente em 2025 (Lei 14.663/2023, faixas de 05/2023)
export const FAIXAS_IRRF_2025 = [
  { limite: 2259.2, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 169.44 },
  { limite: 3751.05, aliquota: 0.15, deducao: 381.44 },
  { limite: 4664.68, aliquota: 0.225, deducao: 662.77 },
  { limite: Infinity, aliquota: 0.275, deducao: 896.0 },
];

// Tabela mensal 2026 (Lei 15.270/2025 — nova 1ª faixa até R$ 2.428,80)
export const FAIXAS_IRRF_2026 = [
  { limite: 2428.8, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
];

export const IRRF_POR_ANO: Record<number, { faixas: typeof FAIXAS_IRRF_2026; simplificado: number }> = {
  2025: { faixas: FAIXAS_IRRF_2025, simplificado: 564.8 },
  2026: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
  // O IRRF não tem reajuste anual: a tabela só muda por lei, e nenhuma lei a
  // alterou para 2027 (conferido em 25/12/2026).
  2027: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
};

// Redução do imposto devido — Lei 15.270/2025 (art. 3º-A da Lei 9.250/95),
// a partir de jan/2026, sobre os rendimentos tributáveis mensais:
//   rendimento ≤ R$ 5.000      → redução de até R$ 312,89 (limitada ao imposto)
//   R$ 5.000 < rendimento ≤ R$ 7.350 → redução = 978,62 − 0,133145 × rendimento
export const IRRF_2026_ISENCAO_ATE = 5000;
export const IRRF_2026_REDUCAO_ATE = 7350;
export const IRRF_2026_REDUCAO_MAX = 312.89;
export const IRRF_2026_REDUCAO_A = 978.62;
export const IRRF_2026_REDUCAO_B = 0.133145;

export const DEDUCAO_SIMPLIFICADA_IRRF_2026 = 607.2;
export const DEDUCAO_DEPENDENTE_IRRF = 189.59;
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
export const FAIXAS_INSS_2026 = [
  { limite: 1621.0, aliquota: 0.075 },
  { limite: 2902.84, aliquota: 0.09 },
  { limite: 4354.27, aliquota: 0.12 },
  { limite: 8475.55, aliquota: 0.14 },
];

export const TETO_INSS_2026 = 8475.55;

// Tabela 2025 (Portaria Interministerial MPS/MF nº 6/2025) — espelha
// supabase/functions/_shared/inss.ts. Rescisões/folhas de anos anteriores
// divergiam da edge, que já é year-aware.
export const FAIXAS_INSS_2025 = [
  { limite: 1518.0, aliquota: 0.075 },
  { limite: 2793.88, aliquota: 0.09 },
  { limite: 4190.83, aliquota: 0.12 },
  { limite: 8157.41, aliquota: 0.14 },
];

export const TETO_INSS_2025 = 8157.41;

export const INSS_POR_ANO: Record<number, { faixas: typeof FAIXAS_INSS_2026; teto: number }> = {
  2025: { faixas: FAIXAS_INSS_2025, teto: TETO_INSS_2025 },
  2026: { faixas: FAIXAS_INSS_2026, teto: TETO_INSS_2026 },
  // 2027: aguarda a portaria interministerial MPS/MF (sai em janeiro, com o INPC
  // fechado de 2026). Até lá o cálculo recusa 2027 de propósito.
};

// Tabela mensal vigente em 2025 (Lei 14.663/2023, faixas de 05/2023)
export const FAIXAS_IRRF_2025 = [
  { limite: 2259.2, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 169.44 },
  { limite: 3751.05, aliquota: 0.15, deducao: 381.44 },
  { limite: 4664.68, aliquota: 0.225, deducao: 662.77 },
  { limite: Infinity, aliquota: 0.275, deducao: 896.0 },
];

// Tabela mensal 2026 (Lei 15.270/2025 — nova 1ª faixa até R$ 2.428,80)
export const FAIXAS_IRRF_2026 = [
  { limite: 2428.8, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
];

export const IRRF_POR_ANO: Record<number, { faixas: typeof FAIXAS_IRRF_2026; simplificado: number }> = {
  2025: { faixas: FAIXAS_IRRF_2025, simplificado: 564.8 },
  2026: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
  // O IRRF não tem reajuste anual: a tabela só muda por lei, e nenhuma lei a
  // alterou para 2027 (conferido em 25/12/2026).
  2027: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
};

// Redução do imposto devido — Lei 15.270/2025 (art. 3º-A da Lei 9.250/95),
// a partir de jan/2026, sobre os rendimentos tributáveis mensais:
//   rendimento ≤ R$ 5.000      → redução de até R$ 312,89 (limitada ao imposto)
//   R$ 5.000 < rendimento ≤ R$ 7.350 → redução = 978,62 − 0,133145 × rendimento
export const IRRF_2026_ISENCAO_ATE = 5000;
export const IRRF_2026_REDUCAO_ATE = 7350;
export const IRRF_2026_REDUCAO_MAX = 312.89;
export const IRRF_2026_REDUCAO_A = 978.62;
export const IRRF_2026_REDUCAO_B = 0.133145;

export const DEDUCAO_SIMPLIFICADA_IRRF_2026 = 607.2;
export const DEDUCAO_DEPENDENTE_IRRF = 189.59;
=======
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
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
