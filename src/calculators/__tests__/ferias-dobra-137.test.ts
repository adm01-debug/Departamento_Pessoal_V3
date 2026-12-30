// Etapa 128 do QA (RN-22 / art. 137 CLT): período aquisitivo em dobra paga o
// dobro das férias e do 1/3; o abono pecuniário (art. 143) não entra na dobra.
import { describe, expect, it } from 'vitest';
import { calcularFerias } from '../beneficios';
import { calculoFerias } from '@/utils/calculoFerias';

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

describe('férias em dobra — art. 137 da CLT', () => {
  it('sem a flag o resultado é o de sempre (dobra zero)', () => {
    const r = calcularFerias(3000, 30, 0, 0, false, 2026);
    expect(r.emDobra).toBe(false);
    expect(r.dobraFerias).toBe(0);
    expect(r.dobraTerco).toBe(0);
    expect(r.bruto).toBe(4000);
    expect(r.feriasPagas).toBe(3000);
    expect(r.tercoPago).toBe(1000);
  });

  it('com a flag, férias e 1/3 dobram e o bruto vira 8.000', () => {
    const r = calcularFerias(3000, 30, 0, 0, true, 2026);
    expect(r.emDobra).toBe(true);
    expect(r.valorFerias).toBe(3000);
    expect(r.tercoConstitucional).toBe(1000);
    expect(r.dobraFerias).toBe(3000);
    expect(r.dobraTerco).toBe(1000);
    expect(r.feriasPagas).toBe(6000);
    expect(r.tercoPago).toBe(2000);
    expect(r.bruto).toBe(8000);
  });

  it('INSS e IRRF incidem sobre a base dobrada', () => {
    const simples = calcularFerias(3000, 30, 0, 0, false, 2026);
    const dobrada = calcularFerias(3000, 30, 0, 0, true, 2026);
    expect(dobrada.inss).toBeGreaterThan(simples.inss);
    expect(dobrada.liquido).toBe(round2(dobrada.bruto - dobrada.inss - dobrada.irrf));
  });

  it('o abono pecuniário não dobra', () => {
    const r = calcularFerias(3000, 20, 10, 0, true, 2026);
    expect(r.valorAbono).toBe(1000);
    expect(r.tercoAbono).toBe(333.33);
    expect(r.dobraFerias).toBe(2000);
    expect(r.dobraTerco).toBe(666.67);
    expect(r.bruto).toBe(6666.67);
  });

  it('o wrapper da tela repassa a flag do período aquisitivo', () => {
    const r = calculoFerias.calcular({ competencia: '2026-12', salarioBase: 3000, diasFerias: 30, emDobra: true });
    expect(r.emDobra).toBe(true);
    expect(r.bruto).toBe(8000);
    expect(r.feriasPagas).toBe(6000);
  });

  it('o valor pago é o que fecha com a fórmula da edge', () => {
    const salario = 4321.98;
    const dias = 22;
    const abono = 8;
    const vd = salario / 30;
    const vf = round2(vd * dias);
    const tc = round2(vf / 3);
    const va = round2(vd * abono);
    const ta = round2(va / 3);
    const edgePago = {
      ferias: round2(vf + vf),
      terco: round2(tc + tc),
      bruto: round2(vf + tc + vf + tc + va + ta),
    };
    const front = calcularFerias(salario, dias, abono, 0, true, 2026);
    expect(front.feriasPagas).toBe(edgePago.ferias);
    expect(front.tercoPago).toBe(edgePago.terco);
    expect(front.bruto).toBe(edgePago.bruto);
  });
});
