import { describe, it, expect } from 'vitest';
import { ajustarHeAprovadaNoPonto } from '../horasExtrasFolha';

describe('ajustarHeAprovadaNoPonto (ponto-jorn-0021)', () => {
  it('abate a falta do dia antes de virar hora extra', () => {
    const doPonto = new Map([['c1|2026-03-02', { extra50: 0, falta: 2 }]]);
    const r = ajustarHeAprovadaNoPonto([{ colaborador_id: 'c1', data: '2026-03-02', horas_solicitadas: 3 }], doPonto);
    expect(r.get('c1|2026-03-02')).toEqual({ extra50: 1, falta: 0 });
  });

  it('HE aprovada que cobre exatamente a falta não gera extra', () => {
    const doPonto = new Map([['c1|2026-03-02', { extra50: 0, falta: 2 }]]);
    const r = ajustarHeAprovadaNoPonto([{ colaborador_id: 'c1', data: '2026-03-02', horas_solicitadas: '2' }], doPonto);
    expect(r.get('c1|2026-03-02')).toEqual({ extra50: 0, falta: 0 });
  });

  it('soma aprovadas do mesmo dia', () => {
    const r = ajustarHeAprovadaNoPonto(
      [
        { colaborador_id: 'c1', data: '2026-03-02', horas_solicitadas: 1 },
        { colaborador_id: 'c1', data: '2026-03-02', horas_solicitadas: 1.5 },
      ],
      new Map()
    );
    expect(r.get('c1|2026-03-02')).toEqual({ extra50: 2.5, falta: 0 });
  });

  it('dia sem ponto e sem aprovada não aparece', () => {
    expect(ajustarHeAprovadaNoPonto([], new Map()).size).toBe(0);
  });
});
