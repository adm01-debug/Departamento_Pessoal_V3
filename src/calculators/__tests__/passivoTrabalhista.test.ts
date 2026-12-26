import { describe, expect, it } from 'vitest';
import { calcularPassivoColaborador } from '../passivoTrabalhista';

const hoje = new Date(2026, 11, 25);
const calcular = (dataAdmissao: string, ferias: { data_fim: string; status: string }[] = []) =>
  calcularPassivoColaborador({ salario: 3000, dataAdmissao, ferias, hoje })!;

describe('passivo trabalhista — férias devidas', () => {
  it('período vencido há 5 dias vale 30 dias, não 5', () => {
    const p = calcular('2025-12-20');
    expect(p.diasVencidos).toBe(5);
    expect(p.diasDevidos).toBe(30);
    expect(p.ferias).toBeCloseTo(3000, 2);
    expect(p.terco).toBeCloseTo(1000, 2);
  });

  it('período em curso vale 2,5 dias por mês trabalhado, não zero', () => {
    const p = calcular('2026-06-25');
    expect(p.diasVencidos).toBe(0);
    expect(p.diasDevidos).toBe(15);
    expect(p.ferias).toBeCloseTo(1500, 2);
  });

  it('soma o período vencido e o que está em curso', () => {
    expect(calcular('2025-06-25').diasDevidos).toBe(45);
  });

  it('recomeça a contagem depois das férias concluídas, sem virar NaN', () => {
    const p = calcular('2020-01-01', [
      { data_fim: '2024-03-10', status: 'concluida' },
      { data_fim: '2026-06-24', status: 'concluida' },
    ]);
    expect(p.diasDevidos).toBe(15);
    expect(Number.isFinite(p.total)).toBe(true);
  });

  it('conta como gozada a férias aprovada que já terminou, mas não a futura nem a só solicitada', () => {
    expect(calcular('2024-01-01', [{ data_fim: '2026-06-24', status: 'aprovada' }]).diasDevidos).toBe(15);
    const semGozo = calcular('2025-06-25').diasDevidos;
    expect(calcular('2025-06-25', [{ data_fim: '2027-01-20', status: 'aprovada' }]).diasDevidos).toBe(semGozo);
    expect(calcular('2025-06-25', [{ data_fim: '2026-12-14', status: 'solicitada' }]).diasDevidos).toBe(semGozo);
  });

  it('total é a soma das parcelas exibidas', () => {
    const p = calcular('2025-06-25');
    expect(p.total).toBeCloseTo(
      p.ferias + p.terco + p.decimoTerceiro + p.fgtsFerias + p.fgts13 + p.multaFgts + p.inssPatronal,
      6
    );
  });

  it('sem salário ou sem admissão não provisiona', () => {
    expect(calcularPassivoColaborador({ salario: 0, dataAdmissao: '2025-01-01', ferias: [], hoje })).toBeNull();
    expect(calcularPassivoColaborador({ salario: 3000, dataAdmissao: null, ferias: [], hoje })).toBeNull();
  });
});
