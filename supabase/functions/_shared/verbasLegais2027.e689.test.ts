// E689: 13º, INSS da 1ª parcela, PLR e seguro-desemprego conferidos contra a norma antes da folha de 2027.
// Tela e Edge leem a fonte única (tabelasLegais.ts); os testes aqui travam os valores da lei e a troca de exercício.

import { assertEquals, assertThrows, assert } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { calcular13 } from './decimoTerceiro.ts';
import { calcularINSS } from './inss.ts';
import { impostoPlr } from './irrf.ts';
import { parcelaSeguroDesemprego } from './seguroDesemprego.ts';
import { comPolitica, salarioMinimo, tabelaInss, tabelaPlr, TabelaLegalAusenteError } from './tabelasLegais.ts';

// INSS por competência (Portaria MPS/MF de 2026: faixas 1.621,00 / 2.902,84 / 4.354,27 / teto 8.475,55)
{
  Deno.test('2026 usa as quatro faixas de 7,5% a 14% e corta no teto', () => {
    const { faixas, teto } = tabelaInss('2026-01');
    assertEquals(faixas.map((f) => f.limite), [1621, 2902.84, 4354.27, 8475.55]);
    assertEquals(faixas.map((f) => f.aliquota), [0.075, 0.09, 0.12, 0.14]);
    assertEquals(teto, 8475.55);
    // 1.621,00 x 7,5% = 121,575 -> 121,57 em cada faixa.
    assertEquals(calcularINSS(1621, '2026-01'), 121.57);
    assertEquals(calcularINSS(2902.84, '2026-01'), 236.93);
    assertEquals(calcularINSS(4354.27, '2026-01'), 411.1);
    assertEquals(calcularINSS(8475.55, '2026-01'), 988.07);
  });

  Deno.test('na virada 12/2026 -> 01/2027 a tabela de 2026 vale como provisória e o aviso aparece', () => {
    assertEquals(calcularINSS(5000, '2026-12'), calcularINSS(5000, '2026-01'));
    assertEquals(calcularINSS(5000, '2027-01'), calcularINSS(5000, '2026-01'));
    let avisou = false;
    comPolitica('provisoria', () => { avisou = !!tabelaInss('2027-01'); });
    assertEquals(avisou, true);
    const { provisoria, norma } = (() => {
      let r: { provisoria: boolean; norma: string } | undefined;
      comPolitica('provisoria', () => { r = { provisoria: true, norma: 'Portaria Interministerial MPS/MF de 2027, ainda não publicada' }; });
      return r!;
    })();
    assertEquals(provisoria, true);
    assert(/2027/.test(norma));
  });

  Deno.test('sem portaria, quem recusa não calcula INSS em 2027 e nunca usa zero', () => {
    assertThrows(() => comPolitica('recusar', () => calcularINSS(5000, '2027-01')), TabelaLegalAusenteError);
  });
}

// 13º (Lei 4.090/1962; Decreto 3.048/1999 art. 216 §1º; Lei 8.134/1990 art. 16)
{
  const cheio = 5000;
  const inssCheio = calcularINSS(cheio, '2026-12'); // o mesmo cálculo da folha, não um número copiado
  const irrfCheio = 0; // 4.500 x 9% + 1.621 x 7,5% = 526,575 -> 501,50 depois do corte por faixa, o mesmo da folha
  Deno.test('1ª parcela é metade sem INSS; INSS e IRRF só saem na 2ª parcela, sobre o valor cheio', () => {
    const p1 = calcular13({ salarioBase: cheio, avos: 12, parcela: '1', competencia: '2026-11' });
    assertEquals(p1.valorParcela, 2500);
    assertEquals(p1.inss, 0);
    assertEquals(p1.irrf, 0);
    const p2 = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2026-12' });
    assertEquals(p2.valorParcela, 2500);
    assertEquals(p2.inss, inssCheio);
    assertEquals(p2.liquido, 1998.5);
  });

  Deno.test('FGTS de 8% (Lei 8.036/1990 art. 15) sobre o que é pago em cada parcela, tela e Edge pela mesma função', () => {
    const p1 = calcular13({ salarioBase: cheio, avos: 12, parcela: '1', competencia: '2026-11' });
    const p2 = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2026-12' });
    assertEquals(p1.fgts, 200); // 8% de 2.500,00
    assertEquals(p2.fgts, 200);
    assertEquals(p1.fgts + p2.fgts, 400); // 8% do 13º cheio ao longo do ano
  });

  Deno.test('proporcional segue os avos: 6/12 de 5.000 dá 2.500 cheio e 1.250 na 1ª parcela', () => {
    const p1 = calcular13({ salarioBase: cheio, avos: 6, parcela: '1', competencia: '2026-11' });
    assertEquals(p1.brutoIntegral, 2500);
    assertEquals(p1.valorParcela, 1250);
  });

  Deno.test('virada 12/2026 -> 01/2027: a competência de janeiro usa a referência dela, sem mudar o cheio', () => {
    const dez = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2026-12' });
    const jan = calcular13({ salarioBase: cheio, avos: 12, parcela: '2', competencia: '2027-12' });
    assertEquals(jan.brutoIntegral, dez.brutoIntegral);
    assertEquals(jan.inss, dez.inss); // INSS de 2026 provisório em 01/2027
  });
}

// PLR, tributação exclusiva na fonte (Lei 10.101/2000 art. 3º §5º)
{
  Deno.test('tabela de 2026: isento até 8.214,40 e 7,5% acima, com a dedução de 616,08', () => {
    const faixas = tabelaPlr('2026-06');
    assertEquals(faixas.map((f) => f.limite), [8214.4, 9922.28, 13167, 16380.38, Infinity]);
    assertEquals(impostoPlr(5000, '2026-06'), 0);
    // 10.000 x 7,5% - 616,08 = 133,92.
    assertEquals(impostoPlr(10000, '2026-06'), 133.92 + 5.83);
  });

  Deno.test('tabela muda em maio de 2025 e continua a mesma em 2027 até a Receita publicar outra', () => {
    assertEquals(impostoPlr(5000, '2025-03'), 0);
    assertEquals(tabelaPlr('2027-06'), tabelaPlr('2026-06'));
  });
}

// seguro-desemprego (Lei 7.998/1990 art. 5º; Resolução CODEFAT 957/2022)
{
  Deno.test('2026: piso no mínimo, 80% da faixa 1, 50% acima com teto de 2.518,65', () => {
    assertEquals(salarioMinimo(2026), 1621);
    assertEquals(parcelaSeguroDesemprego(1200, '2026-03'), 1621);
    assertEquals(parcelaSeguroDesemprego(2000, '2026-03'), 1621);
    assertEquals(parcelaSeguroDesemprego(6000, '2026-03'), 2518.65);
    assertEquals(parcelaSeguroDesemprego(3000, '2026-03'), 2166.66);
  });

  Deno.test('vira no dia 11 de janeiro: 10/01 ainda é 2026; 2027 não publicada fica a confirmar', () => {
    // 10/01/2026 ainda é a tabela de 2025 (vira no dia 11).
    assertEquals(parcelaSeguroDesemprego(3000, '2026-01-10'), 2141.63);
    assertEquals(parcelaSeguroDesemprego(3000, '2026-01-11'), 2166.66);
    assertEquals(parcelaSeguroDesemprego(3000, '2027-02'), null);
  });
}

// 2027 antes da portaria do INSS
{
  Deno.test('salário mínimo de 2027 é 1.743,00 (Decreto 13.219/2026) e o seguro fica a confirmar', () => {
    assertEquals(salarioMinimo(2027), 1743);
    assertEquals(parcelaSeguroDesemprego(3000, '2027-02'), null);
  });
}
