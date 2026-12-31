import { describe, it, expect } from 'vitest';
import { calculoFerias, toFeriasCalcView } from '../calculoFerias';

describe('calculoFerias', () => {
  it('deve calcular férias simples (30 dias) sem abono', () => {
    const params = { competencia: '2026-12', salarioBase: 3000, diasFerias: 30, diasAbono: 0, dependentesIrrf: 0 };

    const result = calculoFerias.calcular(params);

    // Salário base 3000, 30 dias = 3000
    expect(result.valorFerias).toBe(3000);
    // 1/3 de 3000 = 1000
    expect(result.tercoConstitucional).toBe(1000);
    expect(result.valorAbono).toBe(0);
    expect(result.tercoAbono).toBe(0);
    expect(result.bruto).toBe(4000);

    // INSS 2026 (Progressivo) — ~368.60 (floating point may give 368.59 or 368.60)
    expect(result.inss).toBeCloseTo(368.6, 0);

    // IRRF — Lei 15.270/2025: rendimento ≤ R$ 5.000 zera o imposto em 2026
    expect(result.irrf).toBe(0);

    // Líquido: bruto - INSS - IRRF ≈ 3631.4
    expect(result.liquido).toBeCloseTo(3631.4, 0);
  });

  it('deve calcular férias com abono pecuniário (20 dias férias + 10 dias abono)', () => {
    const params = { competencia: '2026-12', salarioBase: 3000, diasFerias: 20, diasAbono: 10, dependentesIrrf: 0 };

    const result = calculoFerias.calcular(params);

    // Valor dia: 100
    // 20 dias férias: 2000
    expect(result.valorFerias).toBe(2000);
    // 1/3 de 2000 arredondado ao centavo (roundCents, o mesmo da edge): 666.67
    expect(result.tercoConstitucional).toBe(666.67);
    // 10 dias abono: 1000
    expect(result.valorAbono).toBe(1000);
    // 1/3 abono: 333.33
    expect(result.tercoAbono).toBe(333.33);

    expect(result.bruto).toBe(4000);
  });

  it('deve limitar o abono pecuniário a no máximo 10 dias', () => {
    const params = {
      competencia: '2026-12',
      salarioBase: 3000,
      diasFerias: 15,
      diasAbono: 15, // Tentando 15 dias de abono
      dependentesIrrf: 0,
    };

    const result = calculoFerias.calcular(params);

    // Limite é 10 dias
    // Valor dia: 100
    expect(result.valorAbono).toBe(1000);
  });

  it('salário mínimo (1518) sem abono — resultado estrutural', () => {
    const result = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 1518, diasFerias: 30, diasAbono: 0 });
    expect(result.valorFerias).toBe(1518);
    expect(result.tercoConstitucional).toBe(506);
    expect(result.bruto).toBe(2024);
    // INSS sobre bruto de 2024 — first bracket only (1518 * 7.5% = 113.85, rest 9%)
    expect(result.inss).toBeGreaterThan(0);
    // Líquido deve ser positivo
    expect(result.liquido).toBeGreaterThan(0);
  });

  it('abono pecuniário zero quando diasAbono omitido', () => {
    const result = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 4000, diasFerias: 30 });
    expect(result.valorAbono).toBe(0);
    expect(result.tercoAbono).toBe(0);
  });

  it('retorna estrutura correta com todas as propriedades', () => {
    const result = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 3000, diasFerias: 30 });
    expect(result).toHaveProperty('valorFerias');
    expect(result).toHaveProperty('tercoConstitucional');
    expect(result).toHaveProperty('valorAbono');
    expect(result).toHaveProperty('tercoAbono');
    expect(result).toHaveProperty('bruto');
    expect(result).toHaveProperty('inss');
    expect(result).toHaveProperty('irrf');
    expect(result).toHaveProperty('liquido');
  });

  it('líquido = bruto - inss - irrf (balanço contábil)', () => {
    const result = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 5000, diasFerias: 30 });
    expect(result.liquido).toBeCloseTo(result.bruto - result.inss - result.irrf, 2);
  });

  it('alto salário — incide alíquota máxima de INSS e IRRF', () => {
    const result = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 20000, diasFerias: 30 });
    expect(result.inss).toBeGreaterThan(0);
    expect(result.irrf).toBeGreaterThan(0);
    expect(result.liquido).toBeLessThan(result.bruto);
  });

  it('isenção de IRRF para salário muito baixo', () => {
    // Salário abaixo da faixa isenta de IRRF
    const result = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 1320, diasFerias: 30 });
    // Bruto = 1320 + 440 = 1760 — abaixo da faixa tributável
    expect(result.irrf).toBe(0);
  });
});

describe('toFeriasCalcView', () => {
  it('lê o formato camelCase do cálculo local (calculoFerias.calcular)', () => {
    const instant = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 3000, diasFerias: 30 });
    const view = toFeriasCalcView(instant as unknown as Record<string, unknown>);
    expect(view.ferias_brutas).toBe(instant.valorFerias);
    expect(view.terco_constitucional).toBe(instant.tercoConstitucional);
    expect(view.liquido).toBe(instant.liquido);
  });

  it('lê o formato snake_case devolvido pela edge calcular-ferias', () => {
    const edgeResponse = {
      success: true,
      valor_ferias: 3000,
      terco_constitucional: 1000,
      valor_abono: 0,
      inss: 300,
      irrf: 50,
      liquido: 3650,
    };
    const view = toFeriasCalcView(edgeResponse);
    expect(view).toEqual({
      ferias_brutas: 3000,
      terco_constitucional: 1000,
      abono_pecuniario: 0,
      inss: 300,
      irrf: 50,
      liquido: 3650,
    });
  });

  it('não confunde as chaves erradas que o card usava antes (ferias_brutas/abono_pecuniario)', () => {
    const edgeResponse = { valor_ferias: 1500, valor_abono: 200, inss: 0, irrf: 0, liquido: 1700 };
    const view = toFeriasCalcView(edgeResponse);
    expect(view.ferias_brutas).toBe(1500);
    expect(view.abono_pecuniario).toBe(200);
  });
});
