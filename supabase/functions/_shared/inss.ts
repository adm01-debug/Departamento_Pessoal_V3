// INSS do empregado. As faixas vêm da fonte única por vigência
// (./tabelasLegais.ts); a tela usa esta mesma função (src/calculators/impostos.ts).
// A referência aceita 'AAAA-MM' (competência) ou 'AAAA-MM-DD' (data). Período
// sem tabela publicada é erro explícito, nunca a tabela de outro ano.
import { type Referencia, tabelaInss } from './tabelasLegais.ts';

const centavos = (v: number) => BigInt(Math.round(v * 100));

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
