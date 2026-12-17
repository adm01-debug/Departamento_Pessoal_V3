import { describe, it, expect, afterEach } from 'vitest';
import {
  calcularINSS,
  calcularIRRF,
  publicarFaixasDoBanco,
  limparFaixasDoBanco,
  inssDoBanco,
  irrfDoBanco,
} from '../impostos';

afterEach(() => limparFaixasDoBanco());

/** Formato que a edge passou a devolver depois de expor `ano` e `limite`. */
const inss2027 = [
  { faixa: '1ª faixa', ano: 2027, limite: 1800, aliquota: 0.08, teto: 9000 },
  { faixa: '2ª faixa', ano: 2027, limite: 3000, aliquota: 0.1, teto: 9000 },
  { faixa: '3ª faixa', ano: 2027, limite: 9000, aliquota: 0.14, teto: 9000 },
];

const irrf2027 = [
  { faixa: '1ª faixa', ano: 2027, limite: 2500, aliquota: 0, deducao: 0 },
  { faixa: '2ª faixa', ano: 2027, limite: null, aliquota: 0.275, deducao: 900 },
];

describe('faixas do banco alimentam o cálculo', () => {
  it('sem override, o exercício não homologado em código continua recusado', () => {
    expect(() => calcularINSS(5000, 2027)).toThrow(/não homologada/);
  });

  it('com override, o exercício do banco passa a ser calculado', () => {
    const tabela = inssDoBanco(inss2027);
    expect(tabela).not.toBeNull();
    publicarFaixasDoBanco({ 2027: tabela! }, undefined);

    // 2027: 7,5% não existe mais — a 1ª faixa é 8% até 1800 e a 2ª 10%.
    // 1800*0,08 = 144 ; (3000-1800)*0,10 = 120 ; (5000-3000)*0,14 = 280
    expect(calcularINSS(5000, 2027)).toBeCloseTo(544, 2);
  });

  it('o override vence a constante no mesmo exercício (2026 do banco != constante)', () => {
    const antes = calcularINSS(3000, 2026);
    publicarFaixasDoBanco(
      { 2026: { faixas: [{ limite: 3000, aliquota: 0.05 }], teto: 3000 } },
      undefined,
    );
    // Uma faixa só a 5% até o teto: 3000*0,05 = 150.
    expect(calcularINSS(3000, 2026)).toBeCloseTo(150, 2);
    expect(calcularINSS(3000, 2026)).not.toBeCloseTo(antes, 2);
  });

  it('IRRF: limite nulo do banco vira "sem teto" e a faixa entra no cálculo', () => {
    const tabela = irrfDoBanco(irrf2027, 600);
    expect(tabela).not.toBeNull();
    expect(tabela!.faixas[tabela!.faixas.length - 1].limite).toBe(Infinity);
    // O IRRF parte da base descontado o INSS do mesmo exercício: sem o INSS de
    // 2027 o cálculo recusa o ano, então os dois são publicados juntos.
    publicarFaixasDoBanco({ 2027: inssDoBanco(inss2027)! }, { 2027: tabela! });
    const irrf = calcularIRRF(10000, 0, 0, false, 2027);
    // Base legal 10000 - 544 = 9456 contra simplificado 10000 - 600 = 9400:
    // vence a legal (menor base). A faixa de 27,5% é a única que incide, com a
    // dedução de 900: 9456 × 27,5% - 900 = 1758,90.
    expect(irrf).toBeCloseTo(1758.9, 2);
  });

  it('IRRF sem exatamente uma faixa sem teto é rejeitado (não publica tabela quebrada)', () => {
    expect(irrfDoBanco([{ limite: 2500, aliquota: 0, deducao: 0 }], 600)).toBeNull();
    expect(
      irrfDoBanco(
        [
          { limite: 2500, aliquota: 0, deducao: 0 },
          { limite: null, aliquota: 0.1, deducao: 0 },
          { limite: null, aliquota: 0.2, deducao: 0 },
        ],
        600,
      ),
    ).toBeNull();
  });

  it('INSS sem limite numa faixa é rejeitado', () => {
    expect(inssDoBanco([])).toBeNull();
    expect(inssDoBanco([{ limite: null, aliquota: 0.08, teto: 9000 }])).toBeNull();
  });

  it('teto do INSS vem da maior faixa, não da primeira', () => {
    const tabela = inssDoBanco([
      { limite: 1800, aliquota: 0.08, teto: null },
      { limite: 3000, aliquota: 0.1, teto: 9000 },
    ]);
    expect(tabela!.teto).toBe(9000);
  });
});
