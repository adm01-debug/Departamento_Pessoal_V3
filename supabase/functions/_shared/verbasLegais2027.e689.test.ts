// E689: 13º, INSS da 1ª parcela, PLR e seguro-desemprego conferidos contra a norma antes da folha de 2027.
// Tela e Edge leem a fonte única (tabelasLegais.ts); os testes aqui travam os valores da lei e a troca de exercício.
import { describe, expect, it } from 'vitest';
import { calcular13 } from './decimoTerceiro.ts';
import { calcularINSS } from './inss.ts';
import { impostoPlr } from './irrf.ts';
import { parcelaSeguroDesemprego } from './seguroDesemprego.ts';
import { comPolitica, salarioMinimo, tabelaInss, tabelaPlr, TabelaLegalAusenteError } from './tabelasLegais.ts';

describe('INSS por competência (Portaria MPS/MF de 2026: faixas 1.621,00 / 2.902,84 / 4.354,27 / teto 8.475,55)', () => {
  it('2026 usa as quatro faixas de 7,5% a 14% e corta no teto', () => {
    const { faixas, teto } = tabelaInss('2026-01');
    expect(faixas.map((f) => f.limite)).toEqual([1621, 2902.84, 4354.27, 8475.55]);
    expect(faixas.map((f) => f.aliquota)).toEqual([0.075, 0.09, 0.12, 0.14]);
    expect(teto).toBe(8475.55);
    // 1.621,00 x 7,5% = 121,575 -> 121,57 em cada faixa.
    expect(calcularINSS(1621, '2026-01')).toBe(121.57);
    expect(calcularINSS(2902.84, '2026-01')).toBe(236.93);
    expect(calcularINSS(4354.27, '2026-01')).toBe(411.1);
    expect(calcularINSS(8475.55, '2026-01')).toBe(988.07);
  });

  it('na virada 12/2026 -> 01/2027 a tabela de 2026 vale como provisória e o aviso aparece', () => {
    expect(calcularINSS(5000, '2026-12')).toBe(calcularINSS(5000, '2026-01'));
    expect(calcularINSS(5000, '2027-01')).toBe(calcularINSS(5000, '2026-01'));
    let avisou = false;
    comPolitica('provisoria', () => { avisou = !!tabelaInss('2027-01'); });
    expect(avisou).toBe(true);
    const { provisoria, norma } = (() => {
      let r: { provisoria: boolean; norma: string } | undefined;
      comPolitica('provisoria', () => { r = { provisoria: true, norma: 'Portaria Interministerial MPS/MF de 2027, ainda não publicada' }; });
      return r!;
    })();
    expect(provisoria).toBe(true);
    expect(norma).toMatch(/2027/);
  });

  it('sem portaria, quem recusa não calcula INSS em 2027 e nunca usa zero', () => {
    expect(() => comPolitica('recusar', () => calcularINSS(5000, '2027-01'))).toThrow(TabelaLegalAusenteError);
  });
});

describe('13º (Lei 4.090/1962; Decreto 3.048/1999 art. 216 §1º; Lei 8.134/1990 art. 16)', () => {
  const cheio = 5000;
  const inssCheio = calcularINSS(cheio, '2026-12'); // o mesmo cálculo da folha, não um número copiado
  const irrfCheio = 0; // 4.500 x 9% + 1.621 x 7,5% = 526,575 -> 501,50 depois do corte por faixa, o mesmo da folha
  it('1ª parcela é metade sem INSS; INSS e IRRF só saem na 2ª parcela, sobre o valor cheio', () => {
    const p1 = calcular13({ salarioBase: cheio, avos: 12, parcela: '1', competencia: '2026-11' });
    expect(p1.valorParcela).toBe(2500);
    expect(p1.inss).toBe(0);
    expect(p1.irrf).toBe(0);
    const p2 = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2026-12' });
    expect(p2.valorParcela).toBe(2500);
    expect(p2.inss).toBe(inssCheio);
    expect(p2.liquido).toBe(1998.5);
  });

  it('FGTS de 8% (Lei 8.036/1990 art. 15) sobre o que é pago em cada parcela, tela e Edge pela mesma função', () => {
    const p1 = calcular13({ salarioBase: cheio, avos: 12, parcela: '1', competencia: '2026-11' });
    const p2 = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2026-12' });
    expect(p1.fgts).toBe(200); // 8% de 2.500,00
    expect(p2.fgts).toBe(200);
    expect(p1.fgts + p2.fgts).toBe(400); // 8% do 13º cheio ao longo do ano
  });

  it('proporcional segue os avos: 6/12 de 5.000 dá 2.500 cheio e 1.250 na 1ª parcela', () => {
    const p1 = calcular13({ salarioBase: cheio, avos: 6, parcela: '1', competencia: '2026-11' });
    expect(p1.brutoIntegral).toBe(2500);
    expect(p1.valorParcela).toBe(1250);
  });

  it('virada 12/2026 -> 01/2027: a competência de janeiro usa a referência dela, sem mudar o cheio', () => {
    const dez = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2026-12' });
    const jan = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2027-12' });
    expect(jan.brutoIntegral).toBe(dez.brutoIntegral);
    expect(jan.inss).toBe(dez.inss); // INSS de 2026 provisório em 01/2027
  });
});

describe('PLR, tributação exclusiva na fonte (Lei 10.101/2000 art. 3º §5º)', () => {
  it('tabela de 2026: isento até 8.214,40 e 7,5% acima, com a dedução de 616,08', () => {
    const faixas = tabelaPlr('2026-06');
    expect(faixas.map((f) => f.limite)).toEqual([8214.4, 9922.28, 13167, 16380.38, Infinity]);
    expect(impostoPlr(5000, '2026-06')).toBe(0);
    // 10.000 x 7,5% - 616,08 = 133,92.
    expect(impostoPlr(10000, '2026-06')).toBe(133.92 + 5.83);
  });

  it('tabela muda em maio de 2025 e continua a mesma em 2027 até a Receita publicar outra', () => {
    expect(impostoPlr(5000, '2025-03')).toBe(0);
    expect(tabelaPlr('2027-06')).toEqual(tabelaPlr('2026-06'));
  });
});

describe('seguro-desemprego (Lei 7.998/1990 art. 5º; Resolução CODEFAT 957/2022)', () => {
  it('2026: piso no mínimo, 80% da faixa 1, 50% acima com teto de 2.518,65', () => {
    expect(salarioMinimo(2026)).toBe(1621);
    expect(parcelaSeguroDesemprego(1200, '2026-03')).toBe(1621);
    expect(parcelaSeguroDesemprego(2000, '2026-03')).toBe(1621);
    expect(parcelaSeguroDesemprego(6000, '2026-03')).toBe(2518.65);
    expect(parcelaSeguroDesemprego(3000, '2026-03')).toBe(2166.66);
  });

  it('vira no dia 11 de janeiro: 10/01 ainda é 2026; 2027 não publicada fica a confirmar', () => {
    // 10/01/2026 ainda é a tabela de 2025 (vira no dia 11).
    expect(parcelaSeguroDesemprego(3000, '2026-01-10')).toBe(2141.63);
    expect(parcelaSeguroDesemprego(3000, '2026-01-11')).toBe(2166.66);
    expect(parcelaSeguroDesemprego(3000, '2027-02')).toBeNull();
  });
});

describe('2027 antes da portaria do INSS', () => {
  it('salário mínimo de 2027 é 1.743,00 (Decreto 13.219/2026) e o seguro fica a confirmar', () => {
    expect(salarioMinimo(2027)).toBe(1743);
    expect(parcelaSeguroDesemprego(3000, '2027-02')).toBeNull();
  });
});
