<<<<<<< HEAD
// Mês com férias, com a conta feita à mão. Pessoas e salários fictícios.
// O recibo já pagou férias, 1/3 e 1ª parcela do 13º: a folha paga só os dias trabalhados.
// INSS de 01/2027 com a tabela de 2026 (provisória): 7,5% até 1.621,00; 9% até 2.902,84;
// 12% até 4.354,27, com os centavos cortados em cada faixa.
import { describe, expect, it } from 'vitest';
import { folhaCalc } from '../folhaCalc';
import {
  feriasDoMes,
  FeriasSemReciboError,
  salarioSemFerias,
  type FeriasRegistro,
} from '../../../supabase/functions/_shared/feriasNaFolha';

const registro = (r: Partial<FeriasRegistro>): FeriasRegistro => ({
  colaborador_id: 'a',
  data_inicio: '2027-01-01',
  data_fim: '2027-01-30',
  dias_gozo: 30,
  status: 'aprovada',
  valor_ferias: 3000,
  valor_terco: 1000,
  descontos_inss: 368.58,
  descontos_irrf: 0,
  pagamento_confirmado_em: '2026-12-29T12:00:00Z',
  ...r,
});
const folha = (salario: number, competencia: string, registros: FeriasRegistro[]) =>
  folhaCalc.processar(salario, { competencia, ferias: feriasDoMes(registros, competencia).get('a') });
const linhas = (r: ReturnType<typeof folha>) =>
  Object.fromEntries(r.detalheEventos!.map((e) => [e.codigo, e.valor] as const));

describe('férias na folha do mês', () => {
  it('30 dias em janeiro com a 1ª parcela do 13º: sobra 1 dia de salário', () => {
    const r = folha(3000, '2027-01', [registro({ valor_adiantamento_13: 1500 })]);
    // Salário 1/30 = 100,00. INSS do mês sobre 4.100,00 = 121,57 + 115,36 + 143,65 = 380,58; o recibo já descontou 368,58.
    expect(linhas(r)).toEqual({
      1000: 100,
      1050: 3000,
      1051: 1000,
      1056: 1500,
      1054: 368.58,
      5018: 3631.42,
      5019: 1500,
      5000: 12,
    });
    expect([r.proventos, r.descontos, r.liquido]).toEqual([5600, 5512, 88]);
    expect([r.inss, r.irrf, r.fgts]).toEqual([380.58, 0, 448]); // FGTS: 8% de 100 + 4.000 + 1.500
  });

  it('16/01 a 14/02: cada mês fica com os seus dias e a soma fecha no recibo', () => {
    const f = [registro({ data_inicio: '2027-01-16', data_fim: '2027-02-14' })];
    const jan = folha(3000, '2027-01', f);
    const fev = folha(3000, '2027-02', f);
    // Janeiro, 16 dias de férias: salário 15/30 = 1.500,00; férias 1.600,00 + 533,33; INSS sobre 3.633,33 = 324,58.
    expect(linhas(jan)).toEqual({ 1000: 1500, 1050: 1600, 1051: 533.33, 1054: 196.58, 5018: 1936.75, 5000: 128 });
    expect(jan.liquido).toBe(1372); // 1.500,00 − 128,00
    // Fevereiro, 14 dias: salário 16/30 = 1.600,00; férias 1.400,00 + 466,67; INSS sobre 3.466,67 = 304,58.
    expect(linhas(fev)).toEqual({ 1000: 1600, 1050: 1400, 1051: 466.67, 1054: 172, 5018: 1694.67, 5000: 132.58 });
    expect(fev.liquido).toBe(1467.42); // 1.600,00 − 132,58
    expect(linhas(jan)[5018] + linhas(fev)[5018]).toBeCloseTo(3631.42, 2);
    expect(folha(3000, '2027-03', f).liquido).toBe(folha(3000, '2027-03', []).liquido);
  });

  it('salário dos dias trabalhados: mês de 31 paga o dia 31; fevereiro não fica abaixo do salário', () => {
    expect(salarioSemFerias(3000, '2027-01', 14)).toBe(1700); // 17 dias
    expect(salarioSemFerias(3000, '2027-04', 14)).toBe(1600); // 16 dias
    expect(salarioSemFerias(3000, '2027-02', 10)).toBe(2000); // 1.000,00 de férias + 2.000,00 = 3.000,00
    expect(salarioSemFerias(3000, '2027-04', 30)).toBe(0);
    expect(salarioSemFerias(3000, '2027-04', 0)).toBe(3000);
  });

  it('IRRF das férias fica no mês do início e não se soma ao do salário', () => {
    const f = [
      registro({
        data_inicio: '2027-01-30',
        data_fim: '2027-02-28',
        valor_ferias: 12000,
        valor_terco: 4000,
        descontos_inss: 988.07,
        descontos_irrf: 3219.55,
      }),
    ];
    const jan = folha(12000, '2027-01', f);
    const fev = folha(12000, '2027-02', f);
    // Janeiro tem 2 dias: 800,00 + 266,67 − 65,87 de INSS = 1.000,80, menos que o IRRF; o resto vai para fevereiro.
    expect(linhas(jan)[1055]).toBe(1000.8);
    expect(linhas(jan)[5018]).toBeUndefined();
    expect(linhas(fev)[1055]).toBe(2218.75);
    expect(linhas(fev)[5001]).toBeUndefined(); // salário de 2 dias (800,00) é isento sozinho
    // Líquido de janeiro: salário de 29 dias, 11.600,00, menos INSS e IRRF só dele.
    expect(jan.liquido).toBeCloseTo(11600 - linhas(jan)[5000] - linhas(jan)[5001], 2);
    expect(jan.inss).toBe(988.07); // um teto só no mês
  });

  it('dois períodos no mesmo mês somam', () => {
    const r = feriasDoMes(
      [
        registro({
          data_inicio: '2027-01-04',
          dias_gozo: 5,
          valor_ferias: 500,
          valor_terco: 166.67,
          descontos_inss: 50,
        }),
        registro({
          data_inicio: '2027-01-18',
          dias_gozo: 5,
          valor_ferias: 500,
          valor_terco: 166.67,
          descontos_inss: 50,
        }),
      ],
      '2027-01'
    ).get('a')!;
    expect([r.dias, r.inss]).toEqual([10, 100]);
  });

  it('pedido sem aprovação não desconta nada e fica marcado; cancelada e rejeitada não contam', () => {
    const r = feriasDoMes([registro({ status: 'solicitada' })], '2027-01').get('a')!;
    expect(r).toMatchObject({ dias: 0, eventos: [], semAprovacao: true });
    expect(feriasDoMes([registro({ cancelado: true }), registro({ status: 'rejeitada' })], '2027-01').size).toBe(0);
  });

  it('recibo sem pagamento registrado fica marcado; sem valor calculado a folha não sai', () => {
    expect(feriasDoMes([registro({ pagamento_confirmado_em: null })], '2027-01').get('a')!.semPagamento).toBe(true);
    expect(() => feriasDoMes([registro({ valor_ferias: 0 })], '2027-01')).toThrow(FeriasSemReciboError);
    expect(() => feriasDoMes([registro({ valor_ferias: 0 })], '2027-03')).not.toThrow();
    // Recibo pela metade: com o bruto e sem o INSS, o líquido sairia em −280,58.
    for (const vazio of [0, null, undefined]) {
      expect(() => feriasDoMes([registro({ descontos_inss: vazio })], '2027-01')).toThrow(
        'Folha não calculada: 1 férias de 01/2027 sem o recibo calculado (valor ou INSS)'
      );
    }
  });
});

describe('salário-família: vale a remuneração do mês (Portaria 13/2026, art. 4º)', () => {
  const cota = (salario: number, extra: Partial<Parameters<typeof folhaCalc.processar>[1]> = {}) =>
    folhaCalc
      .processar(salario, { competencia: '2026-12', dependentesSalarioFamilia: 2, ...extra })
      .detalheEventos!.find((e) => e.codigo === '1010')?.valor ?? 0;

  it('no limite recebe; hora extra que passa do limite tira a cota', () => {
    expect(cota(1980.38)).toBe(135.08); // 2 × 67,54
    expect(cota(1980.39)).toBe(0);
    // 1.900,00 ÷ 210 × 1,5 × 6 h = 81,43 → 1.981,43, acima de 1.980,38.
    expect(cota(1900, { horasExtras50: 6, jornada: 210, domingosFeriados: 0 })).toBe(0);
    expect(cota(1900, { horasExtras50: 5, jornada: 210, domingosFeriados: 0 })).toBe(135.08); // 67,86
  });

  it('falta não faz entrar no limite, e o 1/3 de férias não faz sair', () => {
    expect(cota(2000, { horasFalta: 20, jornada: 210 })).toBe(0);
    const ferias = feriasDoMes(
      [registro({ data_inicio: '2026-12-01', valor_ferias: 1900, valor_terco: 633.33, descontos_inss: 203.65 })],
      '2026-12'
    ).get('a');
    expect(cota(1900, { ferias })).toBe(135.08);
  });
});
||||||| 451674af61
=======
// Mês com férias, com a conta feita à mão. Pessoas e salários fictícios.
// O recibo já pagou férias, 1/3 e 1ª parcela do 13º: a folha paga só os dias trabalhados.
// INSS de 01/2027 com a tabela de 2026 (provisória): 7,5% até 1.621,00; 9% até 2.902,84;
// 12% até 4.354,27, com os centavos cortados em cada faixa.
import { afterEach, describe, expect, it } from 'vitest';
import { calcularFerias } from '@/calculators/beneficios';
import { folhaCalc } from '../folhaCalc';
import {
  feriasDoMes,
  FeriasSemReciboError,
  salarioSemFerias,
  type FeriasRegistro,
} from '../../../supabase/functions/_shared/feriasNaFolha';
import { DOBRA_FORA_DO_INSS, definirDobraParaTeste } from '../../../supabase/functions/_shared/tabelasLegais';

const registro = (r: Partial<FeriasRegistro>): FeriasRegistro => ({
  colaborador_id: 'a',
  data_inicio: '2027-01-01',
  data_fim: '2027-01-30',
  dias_gozo: 30,
  status: 'aprovada',
  valor_ferias: 3000,
  valor_terco: 1000,
  descontos_inss: 368.58,
  descontos_irrf: 0,
  pagamento_confirmado_em: '2026-12-29T12:00:00Z',
  ...r,
});
const folha = (salario: number, competencia: string, registros: FeriasRegistro[]) =>
  folhaCalc.processar(salario, { competencia, ferias: feriasDoMes(registros, competencia).get('a') });
const linhas = (r: ReturnType<typeof folha>) =>
  Object.fromEntries(r.detalheEventos!.map((e) => [e.codigo, e.valor] as const));

describe('férias na folha do mês', () => {
  it('30 dias em janeiro com a 1ª parcela do 13º: sobra 1 dia de salário', () => {
    const r = folha(3000, '2027-01', [registro({ valor_adiantamento_13: 1500 })]);
    // Salário 1/30 = 100,00. INSS do mês sobre 4.100,00 = 121,57 + 115,36 + 143,65 = 380,58; o recibo já descontou 368,58.
    expect(linhas(r)).toEqual({
      1000: 100,
      1050: 3000,
      1051: 1000,
      1056: 1500,
      1054: 368.58,
      5018: 3631.42,
      5019: 1500,
      5000: 12,
    });
    expect([r.proventos, r.descontos, r.liquido]).toEqual([5600, 5512, 88]);
    expect([r.inss, r.irrf, r.fgts]).toEqual([380.58, 0, 448]); // FGTS: 8% de 100 + 4.000 + 1.500
  });

  it('16/01 a 14/02: cada mês fica com os seus dias e a soma fecha no recibo', () => {
    const f = [registro({ data_inicio: '2027-01-16', data_fim: '2027-02-14' })];
    const jan = folha(3000, '2027-01', f);
    const fev = folha(3000, '2027-02', f);
    // Janeiro, 16 dias de férias: salário 15/30 = 1.500,00; férias 1.600,00 + 533,33; INSS sobre 3.633,33 = 324,58.
    expect(linhas(jan)).toEqual({ 1000: 1500, 1050: 1600, 1051: 533.33, 1054: 196.58, 5018: 1936.75, 5000: 128 });
    expect(jan.liquido).toBe(1372); // 1.500,00 − 128,00
    // Fevereiro, 14 dias: salário 16/30 = 1.600,00; férias 1.400,00 + 466,67; INSS sobre 3.466,67 = 304,58.
    expect(linhas(fev)).toEqual({ 1000: 1600, 1050: 1400, 1051: 466.67, 1054: 172, 5018: 1694.67, 5000: 132.58 });
    expect(fev.liquido).toBe(1467.42); // 1.600,00 − 132,58
    expect(linhas(jan)[5018] + linhas(fev)[5018]).toBeCloseTo(3631.42, 2);
    expect(folha(3000, '2027-03', f).liquido).toBe(folha(3000, '2027-03', []).liquido);
  });

  it('salário dos dias trabalhados: mês de 31 paga o dia 31; fevereiro não fica abaixo do salário', () => {
    expect(salarioSemFerias(3000, '2027-01', 14)).toBe(1700); // 17 dias
    expect(salarioSemFerias(3000, '2027-04', 14)).toBe(1600); // 16 dias
    expect(salarioSemFerias(3000, '2027-02', 10)).toBe(2000); // 1.000,00 de férias + 2.000,00 = 3.000,00
    expect(salarioSemFerias(3000, '2027-04', 30)).toBe(0);
    expect(salarioSemFerias(3000, '2027-04', 0)).toBe(3000);
  });

  it('IRRF das férias fica no mês do início e não se soma ao do salário', () => {
    const f = [
      registro({
        data_inicio: '2027-01-30',
        data_fim: '2027-02-28',
        valor_ferias: 12000,
        valor_terco: 4000,
        descontos_inss: 988.07,
        descontos_irrf: 3219.55,
      }),
    ];
    const jan = folha(12000, '2027-01', f);
    const fev = folha(12000, '2027-02', f);
    // Janeiro tem 2 dias: 800,00 + 266,67 − 65,87 de INSS = 1.000,80, menos que o IRRF; o resto vai para fevereiro.
    expect(linhas(jan)[1055]).toBe(1000.8);
    expect(linhas(jan)[5018]).toBeUndefined();
    expect(linhas(fev)[1055]).toBe(2218.75);
    expect(linhas(fev)[5001]).toBeUndefined(); // salário de 2 dias (800,00) é isento sozinho
    // Líquido de janeiro: salário de 29 dias, 11.600,00, menos INSS e IRRF só dele.
    expect(jan.liquido).toBeCloseTo(11600 - linhas(jan)[5000] - linhas(jan)[5001], 2);
    expect(jan.inss).toBe(988.07); // um teto só no mês
  });

  it('dois períodos no mesmo mês somam', () => {
    const r = feriasDoMes(
      [
        registro({
          data_inicio: '2027-01-04',
          dias_gozo: 5,
          valor_ferias: 500,
          valor_terco: 166.67,
          descontos_inss: 50,
        }),
        registro({
          data_inicio: '2027-01-18',
          dias_gozo: 5,
          valor_ferias: 500,
          valor_terco: 166.67,
          descontos_inss: 50,
        }),
      ],
      '2027-01'
    ).get('a')!;
    expect([r.dias, r.inss]).toEqual([10, 100]);
  });

  it('pedido sem aprovação não desconta nada e fica marcado; cancelada e rejeitada não contam', () => {
    const r = feriasDoMes([registro({ status: 'solicitada' })], '2027-01').get('a')!;
    expect(r).toMatchObject({ dias: 0, eventos: [], semAprovacao: true });
    expect(feriasDoMes([registro({ cancelado: true }), registro({ status: 'rejeitada' })], '2027-01').size).toBe(0);
  });

  it('recibo sem pagamento registrado fica marcado; sem valor calculado a folha não sai', () => {
    expect(feriasDoMes([registro({ pagamento_confirmado_em: null })], '2027-01').get('a')!.semPagamento).toBe(true);
    expect(() => feriasDoMes([registro({ valor_ferias: 0 })], '2027-01')).toThrow(FeriasSemReciboError);
    expect(() => feriasDoMes([registro({ valor_ferias: 0 })], '2027-03')).not.toThrow();
    // Recibo pela metade: com o bruto e sem o INSS, o líquido sairia em −280,58.
    for (const vazio of [0, null, undefined]) {
      expect(() => feriasDoMes([registro({ descontos_inss: vazio })], '2027-01')).toThrow(
        'Folha não calculada: 1 férias de 01/2027 sem o recibo calculado (valor ou INSS)'
      );
    }
  });
});

describe('férias em dobra (CLT, art. 137): a chave que espera o contador', () => {
  // R$ 3.000,00, 30 dias em abril/2027, período vencido: recibo de 6.000,00 + 2.000,00.
  const recibo = (inss: number) => [
    registro({
      data_inicio: '2027-04-01',
      data_fim: '2027-04-30',
      valor_ferias: 6000,
      valor_terco: 2000,
      descontos_inss: inss,
      periodo: { em_dobra: true },
    }),
  ];
  afterEach(() => definirDobraParaTeste());

  it('desligada, como hoje: a dobra entra no INSS e no FGTS', () => {
    expect(DOBRA_FORA_DO_INSS).toBe(false);
    expect(calcularFerias(3000, 30, 0, 0, true, '2027-04').inss).toBe(921.5); // sobre 8.000,00
    const r = folha(3000, '2027-04', recibo(921.5));
    expect([r.inss, r.fgts, r.liquido]).toEqual([921.5, 640, 0]);
    expect(linhas(r)[1057]).toBeUndefined();
  });

  it('ligada: recibo e folha tiram a dobra juntos', () => {
    definirDobraParaTeste(true);
    expect(calcularFerias(3000, 30, 0, 0, true, '2027-04').inss).toBe(368.58); // sobre 4.000,00
    const r = folha(3000, '2027-04', recibo(368.58));
    expect(linhas(r)).toMatchObject({ 1050: 3000, 1051: 1000, 1057: 4000 });
    expect([r.inss, r.fgts, r.liquido]).toEqual([368.58, 320, 0]);
    // Quem não está em dobra não muda.
    expect(calcularFerias(3000, 30, 0, 0, false, '2027-04').inss).toBe(368.58);
  });
});

describe('salário-família: vale a remuneração do mês (Portaria 13/2026, art. 4º)', () => {
  const cota = (salario: number, extra: Partial<Parameters<typeof folhaCalc.processar>[1]> = {}) =>
    folhaCalc
      .processar(salario, { competencia: '2026-12', dependentesSalarioFamilia: 2, ...extra })
      .detalheEventos!.find((e) => e.codigo === '1010')?.valor ?? 0;

  it('no limite recebe; hora extra que passa do limite tira a cota', () => {
    expect(cota(1980.38)).toBe(135.08); // 2 × 67,54
    expect(cota(1980.39)).toBe(0);
    // 1.900,00 ÷ 210 × 1,5 × 6 h = 81,43 → 1.981,43, acima de 1.980,38.
    expect(cota(1900, { horasExtras50: 6, jornada: 210, domingosFeriados: 0 })).toBe(0);
    expect(cota(1900, { horasExtras50: 5, jornada: 210, domingosFeriados: 0 })).toBe(135.08); // 67,86
  });

  it('falta não faz entrar no limite, e o 1/3 de férias não faz sair', () => {
    expect(cota(2000, { horasFalta: 20, jornada: 210 })).toBe(0);
    const ferias = feriasDoMes(
      [registro({ data_inicio: '2026-12-01', valor_ferias: 1900, valor_terco: 633.33, descontos_inss: 203.65 })],
      '2026-12'
    ).get('a');
    expect(cota(1900, { ferias })).toBe(135.08);
  });
});
>>>>>>> origin/claude/feat-lote3-261229-1055
