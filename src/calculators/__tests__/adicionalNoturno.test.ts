import { describe, it, expect } from 'vitest';
import { calcularAdicionalNoturnoPorJanela, horaParaMinutos, minutosNoturnos } from '@/calculators/adicionalNoturno';

describe('minutosNoturnos (janela 22h-5h)', () => {
  it('conta o turno inteiro das 22h às 5h', () => {
    expect(minutosNoturnos('22:00', '05:00')).toBe(7 * 60);
  });

  it('conta só a parte dentro da janela quando o turno começa antes', () => {
    // 18h às 23h: só a última hora é noturna.
    expect(minutosNoturnos('18:00', '23:00')).toBe(60);
  });

  it('conta só a parte dentro da janela quando o turno termina depois', () => {
    // 04h às 08h: só a primeira hora é noturna.
    expect(minutosNoturnos('04:00', '08:00')).toBe(60);
  });

  it('não conta nada no turno diurno', () => {
    expect(minutosNoturnos('08:00', '17:00')).toBe(0);
  });

  it('lança em horário inválido', () => {
    expect(() => horaParaMinutos('25:00')).toThrow();
    expect(() => horaParaMinutos('abc')).toThrow();
  });
});

describe('calcularAdicionalNoturnoPorJanela', () => {
  it('aplica a hora reduzida de 52min30s sobre as horas noturnas', () => {
    const r = calcularAdicionalNoturnoPorJanela({
      salarioBase: 3000,
      jornadaMensal: 220,
      faixas: [{ inicio: '22:00', fim: '05:00' }],
    });
    const valorHora = 3000 / 220;
    expect(r.minutosNoturnos).toBe(420);
    expect(r.horasRelogio).toBeCloseTo(7, 6);
    // 7 h de relógio viram 8 h pagas (7 * 60/52,5).
    expect(r.horasReduzidas).toBeCloseTo(8, 6);
    expect(r.adicional).toBeCloseTo(Math.round(valorHora * 8 * 0.2 * 100) / 100, 2);
  });

  it('soma faixas diferentes do mesmo mês', () => {
    const r = calcularAdicionalNoturnoPorJanela({
      salarioBase: 2200,
      jornadaMensal: 220,
      faixas: [
        { inicio: '22:00', fim: '05:00' },
        { inicio: '23:00', fim: '01:00' },
      ],
    });
    expect(r.minutosNoturnos).toBe(420 + 120);
  });

  it('respeita percentual de convenção coletiva', () => {
    const base = calcularAdicionalNoturnoPorJanela({
      salarioBase: 3000,
      jornadaMensal: 220,
      faixas: [{ inicio: '22:00', fim: '05:00' }],
      percentual: 20,
    });
    const cct = calcularAdicionalNoturnoPorJanela({
      salarioBase: 3000,
      jornadaMensal: 220,
      faixas: [{ inicio: '22:00', fim: '05:00' }],
      percentual: 30,
    });
    expect(cct.adicional).toBeCloseTo(base.adicional * 1.5, 2);
  });

  it('devolve zero sem faixas noturnas', () => {
    const r = calcularAdicionalNoturnoPorJanela({
      salarioBase: 3000,
      jornadaMensal: 220,
      faixas: [{ inicio: '08:00', fim: '17:00' }],
    });
    expect(r.adicional).toBe(0);
  });
});
