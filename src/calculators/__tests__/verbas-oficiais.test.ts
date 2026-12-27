// Cada verba com valor feito À MÃO a partir da norma, nas bordas de faixa e nos
// exemplos oficiais. As contas estão nos comentários para quem for conferir.
import { describe, expect, it } from 'vitest';
import { avosDesdeInicio, avosMesCivil } from '../../../supabase/functions/_shared/avos';
import { calcular13, mediaVariaveis13 } from '../../../supabase/functions/_shared/decimoTerceiro';
import { impostoSobreBase } from '../../../supabase/functions/_shared/irrf';
import { calcularRescisaoMotor } from '../../../supabase/functions/calcular-rescisao/motor';
import { folhaCalc } from '@/utils/folhaCalc';
import { calcularRescisaoCore } from '@/utils/rescisaoCalc';
import { calcularDecimo13 } from '../beneficios';
import { calcularINSS, calcularIRRF } from '../impostos';
import { calcularPLR } from '../rescisao';

const dia = (iso: string) => new Date(`${iso}T00:00:00`);

describe('INSS 2026 — Portaria MPS/MF 13/2026, cortando os centavos em cada faixa (MOS eSocial S-1.3, 2.13)', () => {
  it.each([
    [1621.0, 121.57], // 1.621,00 × 7,5% = 121,575
    [1621.01, 121.57], // + 0,01 × 9% = 0,0009
    [2902.84, 236.93], // 121,57 + 1.281,84 × 9% = 115,3656
    [3000.0, 248.58], // 236,93 + 97,16 × 12% = 11,6592
    [4354.27, 411.1], // 236,93 + 1.451,43 × 12% = 174,1716
    [8475.55, 988.07], // 411,10 + 4.121,28 × 14% = 576,9792
    [8475.56, 988.07], // teto
    [50000, 988.07],
  ])('R$ %f → R$ %f', (salario, esperado) => {
    expect(calcularINSS(salario, '2026-12')).toBe(esperado);
  });

  it('teto de 2025 é R$ 951,62 (Portaria MPS/MF 6/2025)', () => {
    // 113,85 + 114,82 + 167,63 + 555,32
    expect(calcularINSS(20000, '2025-12')).toBe(951.62);
  });
});

describe('IRRF 2026 — tabela da Receita com a parcela a deduzir publicada', () => {
  it.each([
    // Acima de 7.350 de rendimento não há redução: sobra só a tabela.
    [2428.8, 0],
    [2428.81, 0], // 182,16075 − 182,16 = 0,00075
    [2826.65, 29.83], // 211,99875 − 182,16
    [2826.66, 29.83], // 423,999 − 394,16
    [3751.05, 168.49], // 562,6575 − 394,16
    [3751.06, 168.49], // 843,9885 − 675,49
    [4664.68, 374.06], // 1.049,553 − 675,49
    [4664.69, 374.05], // 1.282,78975 − 908,73
    [10000, 1841.27], // 2.750,00 − 908,73
  ])('base R$ %f → R$ %f', (base, esperado) => {
    expect(impostoSobreBase(base, 8000, '2026-12')).toBe(esperado);
  });

  it('exemplos oficiais da Receita (notícia de dezembro de 2025)', () => {
    expect(impostoSobreBase(3892.8, 4500, '2026-01')).toBe(0); // 200,39 zerado pela redução
    expect(impostoSobreBase(5392.8, 6000, '2026-01')).toBe(394.54); // 574,29 − 179,75
  });

  it('redução da Lei 15.270/2025 nas bordas', () => {
    expect(impostoSobreBase(4392.8, 5000, '2026-12')).toBe(0); // 312,89 − 312,89
    expect(impostoSobreBase(4392.81, 5000.01, '2026-12')).toBe(0); // 312,89225 − 312,89367
    expect(impostoSobreBase(6742.8, 7350, '2026-12')).toBe(945.53); // 945,54 − 0,00425
    expect(impostoSobreBase(6742.81, 7350.01, '2026-12')).toBe(945.54); // sem redução
  });

  it('o centavo a mais sai: salários completos', () => {
    // 6.000: INSS 641,50; base 5.358,50 × 27,5% = 1.473,5875 − 908,73 − 179,75 = 385,1075
    expect(calcularIRRF(6000, 0, 0, false, '2026-12')).toBe(385.1);
    // 7.000, 3 dependentes, pensão de 500: INSS 781,50; base 5.149,73
    // 1.416,17575 − 908,73 − 46,605 = 460,84075
    expect(calcularIRRF(7000, 3, 500, false, '2026-12')).toBe(460.84);
    // 10.000: INSS 988,07; base 9.011,93 × 27,5% = 2.478,28075 − 908,73
    expect(calcularIRRF(10000, 0, 0, false, '2026-12')).toBe(1569.55);
  });

  it('pensão alimentícia abate a base', () => {
    // 10.000 com pensão de 2.000: base 7.011,93 × 27,5% = 1.928,28075 − 908,73
    expect(calcularIRRF(10000, 0, 2000, false, '2026-12')).toBe(1019.55);
  });
});

describe('avos do 13º — mês do calendário, 15 dias valem o mês', () => {
  it.each([
    ['2026-01-01', '2026-06-15', 6], // o caso medido em 09/11: dava 5
    ['2026-01-01', '2026-06-14', 5],
    ['2026-01-17', '2026-06-15', 6], // janeiro tem 15 dias (17 a 31) e junho também
    ['2026-01-18', '2026-06-15', 5],
    ['2026-02-14', '2026-12-31', 11], // 14 a 28/02 = 15 dias
    ['2026-02-15', '2026-12-31', 10],
    ['2026-01-01', '2026-12-31', 12],
    ['2026-12-17', '2026-12-31', 1],
    ['2026-12-18', '2026-12-31', 0],
    ['2026-08-01', '2027-01-20', 6], // aviso indenizado que passa do ano
  ])('%s a %s → %i', (de, ate, esperado) => {
    expect(avosMesCivil(dia(de), dia(ate))).toBe(esperado);
  });

  it.each([
    ['2026-01-10', '2026-02-09', 1],
    ['2026-01-10', '2026-02-23', 1], // 14 dias de sobra
    ['2026-01-10', '2026-02-24', 2], // 15 dias de sobra (CLT 146: "superior a 14 dias")
    ['2026-01-31', '2026-02-28', 1],
    ['2025-03-10', '2026-03-09', 12],
  ])('férias, contadas da admissão: %s a %s → %i', (de, ate, esperado) => {
    expect(avosDesdeInicio(dia(de), dia(ate))).toBe(esperado);
  });

  it('rescisão em 15/06 paga 6/12 nos dois motores', () => {
    const comum = { dataAdmissao: '2020-03-10', dataDesligamento: '2026-06-15', tipo: 'pedido_demissao' };
    const tela = calcularRescisaoCore({
      ...comum,
      salario: 3000,
      avisoTrabalhado: true,
      feriasVencidas: false,
      saldoFGTS: 0,
    });
    const edge = calcularRescisaoMotor({
      ...comum,
      salarioBase: 3000,
      avisoTrabalhado: true,
      feriasVencidas: false,
      saldoFGTS: 0,
    });
    expect([tela.meses13, tela.decimoTerceiro]).toEqual([6, 1500]);
    expect([edge.meses13, edge.decimoTerceiro]).toEqual([6, 1500]);
  });

  it('dependente abate o IRRF do 13º na rescisão (Lei 8.134/1990, art. 16, IV)', () => {
    const r = (dependentes: number) =>
      calcularRescisaoCore({
        salario: 12000,
        dataAdmissao: '2020-01-10',
        dataDesligamento: '2026-12-31',
        tipo: 'pedido_demissao',
        avisoTrabalhado: true,
        feriasVencidas: false,
        saldoFGTS: 0,
        dependentes,
      }).irrf;
    // Um dependente vale 189,59 × 27,5% = 52,137 em cada uma das duas bases.
    expect(r(0) - r(1)).toBeCloseTo(104.28, 1);
  });
});

describe('13º — Lei 4.090/1962, Decreto 10.854/2021', () => {
  const base = { salarioBase: 3000, avos: 12, competencia: '2026-12' };

  it('1ª parcela: metade, sem INSS nem IRRF, com FGTS', () => {
    expect(calcular13({ ...base, parcela: '1' })).toMatchObject({
      valorParcela: 1500,
      inss: 0,
      irrf: 0,
      fgts: 120,
      liquido: 1500,
    });
  });

  it('2ª parcela: o resto, com INSS sobre o valor cheio', () => {
    expect(calcular13({ ...base, parcela: '2' })).toMatchObject({
      brutoIntegral: 3000,
      adiantamento: 1500,
      valorParcela: 1500,
      inss: 248.58,
      irrf: 0,
      fgts: 120,
      liquido: 1251.42,
    });
  });

  it('13º alto: IRRF exclusivo, com dependente e pensão', () => {
    // 10.000: INSS 988,07; base 10.000 − 988,07 − 189,59 − 1.000 = 7.822,34
    // × 27,5% = 2.151,1435 − 908,73 = 1.242,4135
    const r = calcular13({ ...base, salarioBase: 10000, parcela: '2', dependentes: 1, pensao: 1000 });
    expect(r).toMatchObject({ inss: 988.07, irrf: 1242.41, pensao: 1000 });
    expect(r.liquido).toBe(1769.52); // 5.000 − 988,07 − 1.242,41 − 1.000
  });

  it('quem teve aumento depois da 1ª parcela recebe a diferença na 2ª', () => {
    const r = calcular13({ ...base, salarioBase: 3300, parcela: '2', primeiraParcelaPaga: 1500 });
    // INSS de 3.300: 236,93 + 397,16 × 12% = 47,6592
    expect(r).toMatchObject({ valorParcela: 1800, adiantamento: 1500, inss: 284.58, liquido: 1515.42 });
  });

  it('proporcional: 7 avos de R$ 3.000', () => {
    expect(calcular13({ ...base, avos: 7, parcela: '1' }).valorParcela).toBe(875); // 1.750 ÷ 2
  });

  it('médias: 1/11 em dezembro e acerto por 12 até 10 de janeiro (art. 77)', () => {
    const janANov = Array(11).fill(500);
    expect(mediaVariaveis13(janANov, 'dezembro')).toBe(500);
    expect(mediaVariaveis13([...janANov, 1700], 'acerto')).toBe(600); // 7.200 ÷ 12
    // Entrou em agosto (5 meses): divide pelos meses trabalhados, os avos fazem o resto.
    expect(mediaVariaveis13([400, 400, 400, 400], 'dezembro', 5)).toBe(400);
    expect(calcular13({ ...base, mediaVariaveis: 500, parcela: '2' }).brutoIntegral).toBe(3500);
  });

  it('a tela usa a mesma conta da função', () => {
    const tela = calcularDecimo13({ salarioBase: 3000, mesesTrabalhados: 12, parcela: 2, competencia: '2026-12' });
    expect(tela).toEqual({ bruto: 1500, inss: 248.58, irrf: 0, fgts: 120, liquido: 1251.42 });
  });

  it('na folha, a 1ª parcela não aumenta o INSS do mês (dava R$ 182,92 a mais)', () => {
    const sem = folhaCalc.processar(3000, { competencia: '2026-11' });
    const com = folhaCalc.processar(3000, { competencia: '2026-11', parcela13: 1 });
    expect([com.inss, com.irrf]).toEqual([sem.inss, sem.irrf]);
    expect(com.fgts).toBe(360); // 240 do mês + 120 da parcela
    expect(com.liquido).toBeCloseTo(sem.liquido + 1500, 2);
  });

  it('na folha, a 2ª parcela é tributada em separado do salário', () => {
    const com = folhaCalc.processar(3000, { competencia: '2026-12', parcela13: 2 });
    // Dois INSS de 248,58 e nenhum IRRF; antes: INSS 641,51 e IRRF 385,11 sobre a soma.
    expect(com.descontos).toBeCloseTo(497.16, 2);
    expect(com.liquido).toBeCloseTo(3000 + 1500 - 497.16, 2);
  });
});

describe('PLR — Receita, tabela em vigor desde maio de 2025', () => {
  it.each([
    [8214.4, 0],
    [8214.41, 0], // 616,08075 − 616,08
    [9922.28, 128.09], // 744,171 − 616,08
    [9922.29, 128.09], // 1.488,3435 − 1.360,25
    [13167.0, 614.8], // 1.975,05 − 1.360,25
    [16380.38, 1337.8], // 3.685,5855 − 2.347,78
    [20000, 2333.2], // 5.500 − 3.166,80
  ])('R$ %f → IRRF R$ %f', (valor, esperado) => {
    expect(calcularPLR(valor, '2026-12').irrf).toBe(esperado);
  });

  it('janeiro a abril de 2025 usa a tabela anterior', () => {
    expect(calcularPLR(12000, '2025-04').irrf).toBe(482.77); // 1.800 − 1.317,23
    expect(calcularPLR(12000, '2025-05').irrf).toBe(439.75); // 1.800 − 1.360,25
  });
});
