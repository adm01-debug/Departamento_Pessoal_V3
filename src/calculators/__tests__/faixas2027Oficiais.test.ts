// E028: 01/2027 contra as tabelas oficiais, conferidas em 02/01/2027.
// INSS (provisório, Portaria MPS/MF nº 13, de 09/01/2026):
//   gov.br/inss/pt-br/direitos-e-deveres/inscricao-e-contribuicao/tabela-de-contribuicao-mensal
// IRRF (Lei nº 15.191/2025 e Lei nº 15.270/2025):
//   gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026
// O motor corta na 2ª casa em cada faixa (eSocial, ver `_shared/inss.ts`).
import { describe, expect, it } from 'vitest';
import { calcularINSS } from '../../../supabase/functions/_shared/inss';
import { tabelaIrrf } from '../../../supabase/functions/_shared/tabelasLegais';

describe('E028: INSS na borda de cada faixa', () => {
  it.each([
    [1621.0, 121.57],
    [1621.01, 121.57],
    [2902.84, 236.93],
    [2902.85, 236.93],
    [4354.27, 411.1],
    [4354.28, 411.1],
    [8475.55, 988.07],
    [8475.56, 988.07],
  ])('base %s paga %s em 12/2026 e em 01/2027', (base, inss) => {
    expect(calcularINSS(base, '2026-12')).toBe(inss);
    expect(calcularINSS(base, '2027-01')).toBe(inss);
  });
});

describe('E028: tabela do IRRF de 01/2027', () => {
  it('tem as faixas, deduções e a redução publicadas pela Receita', () => {
    const t = tabelaIrrf('2027-01');
    expect(t.faixas).toEqual([
      { limite: 2428.8, aliquota: 0, deducao: 0 },
      { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
      { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
      { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
      { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
    ]);
    expect(t.reducao).toEqual({ isentoAte: 5000, reduzAte: 7350, maximo: 312.89, a: 978.62, b: 0.133145 });
  });
});
