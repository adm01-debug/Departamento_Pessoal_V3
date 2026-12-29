// INSS do empregado. As faixas vêm da fonte única por vigência
// (./tabelasLegais.ts); a tela usa esta mesma função (src/calculators/impostos.ts).
// A referência aceita 'AAAA-MM' (competência) ou 'AAAA-MM-DD' (data). Período
// sem tabela publicada é erro explícito, nunca a tabela de outro ano.
import { type Referencia, tabelaInss } from './tabelasLegais.ts';

<<<<<<< HEAD
type TabelaInss = { tetoCents: bigint; faixasCents: readonly (readonly [bigint, bigint])[] };

const TABELAS: Readonly<Record<string, TabelaInss>> = {
  '2025': {
    tetoCents: 815_741n,
    faixasCents: [
      [151_800n, 75n], // até 1.518,00 @ 7,5%
      [279_388n, 90n], // até 2.793,88 @ 9%
      [419_083n, 120n], // até 4.190,83 @ 12%
      [815_741n, 140n], // até 8.157,41 @ 14%
    ],
  },
  '2026': {
    tetoCents: 847_555n,
    faixasCents: [
      [162_100n, 75n], // até 1.621,00 @ 7,5%
      [290_284n, 90n], // até 2.902,84 @ 9%
      [435_427n, 120n], // até 4.354,27 @ 12%
      [847_555n, 140n], // até 8.475,55 @ 14%
    ],
  },
};

// PROVISÓRIO (decisão do dono em 25/12/2026): 2027 usa a tabela de 2026 até sair a
// portaria MPS/MF. Ao trocar, recalcular o que foi gerado com competência de 2027.
const TABELAS_PROVISORIAS: Readonly<Record<string, TabelaInss>> = { '2027': TABELAS['2026'] };

// Fail-closed: ano sem tabela homologada (ou competência malformada) é
// erro explícito, nunca aplica a tabela errada.
function tabelaDe(referencia: string) {
  const ano = referencia.slice(0, 4);
  // A referência pode ser 'YYYY-MM' ou 'YYYY-MM-DD' — o mês precisa ser
  // válido nos dois formatos ('2026-13' não pode cair na tabela de 2026).
  const mes = referencia.slice(5, 7);
  const tabela = TABELAS[ano] ?? TABELAS_PROVISORIAS[ano];
  if (!tabela || (mes !== '' && !(Number(mes) >= 1 && Number(mes) <= 12))) {
    throw new Error(`Tabela INSS não homologada para a referência ${referencia}`);
  }
  return tabela;
}
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
const TABELAS: Readonly<
  Record<string, { tetoCents: bigint; faixasCents: readonly (readonly [bigint, bigint])[] }>
> = {
  '2025': {
    tetoCents: 815_741n,
    faixasCents: [
      [151_800n, 75n], // até 1.518,00 @ 7,5%
      [279_388n, 90n], // até 2.793,88 @ 9%
      [419_083n, 120n], // até 4.190,83 @ 12%
      [815_741n, 140n], // até 8.157,41 @ 14%
    ],
  },
  '2026': {
    tetoCents: 847_555n,
    faixasCents: [
      [162_100n, 75n], // até 1.621,00 @ 7,5%
      [290_284n, 90n], // até 2.902,84 @ 9%
      [435_427n, 120n], // até 4.354,27 @ 12%
      [847_555n, 140n], // até 8.475,55 @ 14%
    ],
  },
};

// Fail-closed: ano sem tabela homologada (ou competência malformada) é
// erro explícito, nunca aplica a tabela errada.
function tabelaDe(referencia: string) {
  const ano = referencia.slice(0, 4);
  // A referência pode ser 'YYYY-MM' ou 'YYYY-MM-DD' — o mês precisa ser
  // válido nos dois formatos ('2026-13' não pode cair na tabela de 2026).
  const mes = referencia.slice(5, 7);
  const tabela = TABELAS[ano];
  if (!tabela || (mes !== '' && !(Number(mes) >= 1 && Number(mes) <= 12))) {
    throw new Error(`Tabela INSS não homologada para a referência ${referencia}`);
  }
  return tabela;
}
=======
const centavos = (v: number) => BigInt(Math.round(v * 100));
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)

// INSS progressivo em centavos. Soma as contribuições das faixas em milésimos
// de centavo e trunca o total uma vez (IN RFB 2110/2022).
export function calcularINSSCents(baseCents: bigint, referencia: Referencia): bigint {
  if (baseCents <= 0n) return 0n;
  const { teto, faixas } = tabelaInss(referencia);
  const tetoCents = centavos(teto);
  const b = baseCents < tetoCents ? baseCents : tetoCents;
  let inssMilesimos = 0n;
  let anterior = 0n;
  for (const faixa of faixas) {
    if (b <= anterior) break;
    const limite = centavos(faixa.limite);
    const naFaixa = (b < limite ? b : limite) - anterior;
    inssMilesimos += naFaixa * BigInt(Math.round(faixa.aliquota * 1000));
    anterior = limite;
  }
  return inssMilesimos / 1000n;
}

// INSS progressivo em reais. Delega ao cálculo exato em centavos: acumular
// faixas em float antes do truncamento perde 1 centavo em bases com
// centavos exatos na fronteira (ex.: 1.700,50 → 128,73, não 128,72).
export function calcularINSS(salario: number, referencia: Referencia): number {
  if (!Number.isFinite(salario) || salario <= 0) return 0;
  return Number(calcularINSSCents(centavos(salario), referencia)) / 100;
}
