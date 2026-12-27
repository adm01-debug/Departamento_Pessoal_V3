// IRRF mensal. Faixas, deduções e redução vêm da fonte única por vigência
// (./tabelasLegais.ts); a tela usa esta mesma função (src/calculators/impostos.ts).
// Acúmulo faixa a faixa em centavos inteiros (BigInt) com truncamento único,
// mesma convenção do INSS.
import { calcularINSS } from './inss.ts';
import { type Referencia, tabelaIrrf } from './tabelasLegais.ts';

export function calcIRRF(bruto: number, dependentes = 0, referencia: Referencia, outrasDeducoes = 0): number {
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
