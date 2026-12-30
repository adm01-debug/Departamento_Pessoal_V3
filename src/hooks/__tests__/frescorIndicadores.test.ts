import { describe, expect, it } from 'vitest';
import { DIAS_ATRASO_INDICADORES, avaliarFrescorIndicadores } from '@/hooks/useIndicadoresPessoal';

const AGORA = new Date('2026-12-17T09:00:00Z');

function serie(...datas: string[]) {
  return {
    cadastros_diarios: datas.map((data) => ({
      data,
      departamento: 'Financeiro',
      status: 'ativo',
      total: 1,
    })),
  };
}

describe('avaliarFrescorIndicadores', () => {
  it('mede o atraso pelo ponto mais recente da série, não pela ordem recebida', () => {
    const frescor = avaliarFrescorIndicadores(serie('2026-10-10', '2026-10-15', '2026-10-01'), AGORA);
    expect(frescor.dadoMaisRecente).toBe('2026-10-15');
    expect(frescor.diasAtraso).toBe(63);
    expect(frescor.atrasado).toBe(true);
  });

  it('não acusa atraso quando o dado é de hoje', () => {
    const frescor = avaliarFrescorIndicadores(serie('2026-12-17'), AGORA);
    expect(frescor.diasAtraso).toBe(0);
    expect(frescor.atrasado).toBe(false);
  });

  it('tolera um fim de semana: acusa só a partir do terceiro dia', () => {
    expect(avaliarFrescorIndicadores(serie('2026-12-15'), AGORA).atrasado).toBe(false);
    expect(avaliarFrescorIndicadores(serie('2026-12-14'), AGORA).atrasado).toBe(true);
    expect(DIAS_ATRASO_INDICADORES).toBe(3);
  });

  it('fica neutro sem série: não afirma frescor que não pode medir', () => {
    expect(avaliarFrescorIndicadores({ cadastros_diarios: [] }, AGORA)).toEqual({
      dadoMaisRecente: null,
      diasAtraso: null,
      atrasado: false,
    });
    expect(avaliarFrescorIndicadores(null, AGORA).atrasado).toBe(false);
    expect(avaliarFrescorIndicadores(undefined, AGORA).dadoMaisRecente).toBeNull();
  });

  it('ignora datas inválidas em vez de virar NaN', () => {
    const frescor = avaliarFrescorIndicadores(serie('data-ruim', '', '2026-12-16'), AGORA);
    expect(frescor.dadoMaisRecente).toBe('2026-12-16');
    expect(frescor.diasAtraso).toBe(1);
  });

  it('aceita timestamp completo, usando só a data', () => {
    const frescor = avaliarFrescorIndicadores(serie('2026-12-16T23:30:00Z'), AGORA);
    expect(frescor.dadoMaisRecente).toBe('2026-12-16');
    expect(frescor.diasAtraso).toBe(1);
  });

  it('nunca devolve atraso negativo quando o dado está à frente do relógio', () => {
    const frescor = avaliarFrescorIndicadores(serie('2026-12-20'), AGORA);
    expect(frescor.diasAtraso).toBe(0);
    expect(frescor.atrasado).toBe(false);
  });
});
