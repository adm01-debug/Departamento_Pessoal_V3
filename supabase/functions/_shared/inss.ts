// INSS do empregado. As faixas vêm da fonte única por vigência
// (./tabelasLegais.ts); a tela usa esta mesma função (src/calculators/impostos.ts).
// A referência aceita 'AAAA-MM' (competência) ou 'AAAA-MM-DD' (data). Período
// sem tabela publicada é erro explícito, nunca a tabela de outro ano.
import { type Referencia, tabelaInss } from './tabelasLegais.ts';

const centavos = (v: number) => BigInt(Math.round(v * 100));

// INSS progressivo em centavos, cortando na 2ª casa EM CADA FAIXA: é assim que
// o eSocial apura (Manual de Orientação S-1.3, S-1200 item 5.2 e S-5001 item
// 2.13). Somar tudo e cortar uma vez só, como antes, cobrava até 3 centavos a mais.
export function calcularINSSCents(baseCents: bigint, referencia: Referencia): bigint {
  if (baseCents <= 0n) return 0n;
  const { teto, faixas } = tabelaInss(referencia);
  const tetoCents = centavos(teto);
  const b = baseCents < tetoCents ? baseCents : tetoCents;
  let inss = 0n;
  let anterior = 0n;
  for (const faixa of faixas) {
    if (b <= anterior) break;
    const limite = centavos(faixa.limite);
    const naFaixa = (b < limite ? b : limite) - anterior;
    inss += (naFaixa * BigInt(Math.round(faixa.aliquota * 1000))) / 1000n;
    anterior = limite;
  }
  return inss;
}

// INSS progressivo em reais. Delega ao cálculo em centavos inteiros.
export function calcularINSS(salario: number, referencia: Referencia): number {
  if (!Number.isFinite(salario) || salario <= 0) return 0;
  return Number(calcularINSSCents(centavos(salario), referencia)) / 100;
}
