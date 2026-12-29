// IRRF mensal. Faixas, deduções e redução vêm da fonte única por vigência
// (./tabelasLegais.ts); a tela usa esta mesma função (src/calculators/impostos.ts).
// Acúmulo faixa a faixa em centavos inteiros (BigInt) com truncamento único,
// mesma convenção do INSS.
import { calcularINSS } from './inss.ts';
import { type Referencia, tabelaIrrf } from './tabelasLegais.ts';

<<<<<<< HEAD
// Tabela mensal vigente em 2025 (Lei 14.663/2023, faixas de 05/2023)
const FAIXAS_IRRF_2025 = [
  { limite: 2259.2, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 169.44 },
  { limite: 3751.05, aliquota: 0.15, deducao: 381.44 },
  { limite: 4664.68, aliquota: 0.225, deducao: 662.77 },
  { limite: Infinity, aliquota: 0.275, deducao: 896.0 },
];

// Tabela mensal 2026 (Lei 15.270/2025 — nova 1ª faixa até R$ 2.428,80)
const FAIXAS_IRRF_2026 = [
  { limite: 2428.8, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
];

const IRRF_POR_ANO: Record<number, { faixas: typeof FAIXAS_IRRF_2026; simplificado: number }> = {
  2025: { faixas: FAIXAS_IRRF_2025, simplificado: 564.8 },
  2026: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
  // Só muda por lei, e nenhuma alterou a tabela para 2027 (conferido em 25/12/2026).
  2027: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
};

// Redução do imposto devido — Lei 15.270/2025 (art. 3º-A da Lei 9.250/95),
// a partir de jan/2026, sobre os rendimentos tributáveis mensais:
//   rendimento ≤ R$ 5.000      → redução de até R$ 312,89 (limitada ao imposto)
//   R$ 5.000 < rendimento ≤ R$ 7.350 → redução = 978,62 − 0,133145 × rendimento
const IRRF_2026_ISENCAO_ATE = 5000;
const IRRF_2026_REDUCAO_ATE = 7350;
const IRRF_2026_REDUCAO_MAX = 312.89;
const IRRF_2026_REDUCAO_A = 978.62;
const IRRF_2026_REDUCAO_B = 0.133145;

const DEDUCAO_DEPENDENTE_IRRF = 189.59;

function anoCompetencia(competencia: string): number {
  const ano = Number(competencia.slice(0, 4));
  return Number.isFinite(ano) && ano > 0 ? ano : 2026;
}

// Fail-closed, igual a `tabelaDe` em ./inss.ts. Antes esta função fazia
// `IRRF_POR_ANO[Math.max(2025, Math.min(ano, 2026))]`: um exercício sem tabela
// homologada era CLAMPADO para o mais próximo e o imposto saía calculado com a
// tabela do ano errado, sem erro e sem aviso — enquanto o INSS da mesma
// competência recusava. Qualquer competência >= 2028 cai aqui até que a
// portaria do exercício seja adicionada a IRRF_POR_ANO.
function tabelaIRRFDe(ano: number, competencia: string) {
  const tabela = IRRF_POR_ANO[ano];
  if (!tabela) {
    throw new Error(`Tabela IRRF não homologada para a referência ${competencia}`);
  }
  return tabela;
}

export function calcIRRF(
  bruto: number,
  dependentes = 0,
  competencia: string,
  outrasDeducoes = 0
): number {
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
// Tabela mensal vigente em 2025 (Lei 14.663/2023, faixas de 05/2023)
const FAIXAS_IRRF_2025 = [
  { limite: 2259.2, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 169.44 },
  { limite: 3751.05, aliquota: 0.15, deducao: 381.44 },
  { limite: 4664.68, aliquota: 0.225, deducao: 662.77 },
  { limite: Infinity, aliquota: 0.275, deducao: 896.0 },
];

// Tabela mensal 2026 (Lei 15.270/2025 — nova 1ª faixa até R$ 2.428,80)
const FAIXAS_IRRF_2026 = [
  { limite: 2428.8, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
];

const IRRF_POR_ANO: Record<number, { faixas: typeof FAIXAS_IRRF_2026; simplificado: number }> = {
  2025: { faixas: FAIXAS_IRRF_2025, simplificado: 564.8 },
  2026: { faixas: FAIXAS_IRRF_2026, simplificado: 607.2 },
};

// Redução do imposto devido — Lei 15.270/2025 (art. 3º-A da Lei 9.250/95),
// a partir de jan/2026, sobre os rendimentos tributáveis mensais:
//   rendimento ≤ R$ 5.000      → redução de até R$ 312,89 (limitada ao imposto)
//   R$ 5.000 < rendimento ≤ R$ 7.350 → redução = 978,62 − 0,133145 × rendimento
const IRRF_2026_ISENCAO_ATE = 5000;
const IRRF_2026_REDUCAO_ATE = 7350;
const IRRF_2026_REDUCAO_MAX = 312.89;
const IRRF_2026_REDUCAO_A = 978.62;
const IRRF_2026_REDUCAO_B = 0.133145;

const DEDUCAO_DEPENDENTE_IRRF = 189.59;

function anoCompetencia(competencia: string): number {
  const ano = Number(competencia.slice(0, 4));
  return Number.isFinite(ano) && ano > 0 ? ano : 2026;
}

// Fail-closed, igual a `tabelaDe` em ./inss.ts. Antes esta função fazia
// `IRRF_POR_ANO[Math.max(2025, Math.min(ano, 2026))]`: um exercício sem tabela
// homologada era CLAMPADO para o mais próximo e o imposto saía calculado com a
// tabela do ano errado, sem erro e sem aviso — enquanto o INSS da mesma
// competência recusava. Qualquer competência >= 2027 cai aqui até que a
// portaria do exercício seja adicionada a IRRF_POR_ANO.
function tabelaIRRFDe(ano: number, competencia: string) {
  const tabela = IRRF_POR_ANO[ano];
  if (!tabela) {
    throw new Error(`Tabela IRRF não homologada para a referência ${competencia}`);
  }
  return tabela;
}

export function calcIRRF(
  bruto: number,
  dependentes = 0,
  competencia: string,
  outrasDeducoes = 0
): number {
=======
export function calcIRRF(bruto: number, dependentes = 0, referencia: Referencia, outrasDeducoes = 0): number {
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
  if (!Number.isFinite(bruto) || bruto <= 0) return 0;
  const { faixas, simplificado, dependente, reducao } = tabelaIrrf(referencia);
  const inss = calcularINSS(bruto, referencia);
  const baseLegal = bruto - inss - dependentes * dependente - outrasDeducoes;
  // Vale a base mais favorável ao contribuinte: deduções legais ou desconto simplificado.
  const base = Math.max(0, Math.min(baseLegal, bruto - simplificado));
  if (base <= 0) return 0;
  const baseCents = BigInt(Math.round(base * 100));
  let impostoMilesimos = 0n;
  let anterior = 0n;
  for (const f of faixas) {
    if (baseCents <= anterior) break;
    const limite = f.limite === Infinity ? baseCents : BigInt(Math.round(f.limite * 100));
    const naFaixa = (baseCents < limite ? baseCents : limite) - anterior;
    impostoMilesimos += naFaixa * BigInt(Math.round(f.aliquota * 1000));
    anterior = limite;
    if (baseCents <= limite) break;
  }
  const imposto = Math.max(0, Number(impostoMilesimos / 1000n) / 100);

  // Lei 15.270/2025: redução sobre os rendimentos tributáveis do mês (bruto), não sobre a base.
  if (reducao && bruto <= reducao.reduzAte) {
    const valor =
      bruto <= reducao.isentoAte
        ? Math.min(imposto, reducao.maximo)
        : Math.max(0, reducao.a - reducao.b * bruto);
    return Math.max(0, Math.round((imposto - valor) * 100) / 100);
  }
  return imposto;
}
