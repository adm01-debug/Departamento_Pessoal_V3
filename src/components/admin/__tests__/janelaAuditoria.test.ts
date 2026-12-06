import { describe, expect, it } from 'vitest';
import { JANELA_PADRAO_DIAS, intervaloParaRpc, janelaPadrao, validarJanela } from '../janelaAuditoria';

describe('janelaPadrao', () => {
  it('preserva o comportamento anterior da tela: últimos 30 dias', () => {
    const hoje = new Date(2026, 11, 6);
    expect(JANELA_PADRAO_DIAS).toBe(30);
    expect(janelaPadrao(hoje)).toEqual({ de: '2026-11-06', ate: '2026-12-06' });
  });

  it('atravessa virada de mês e de ano sem errar o dia', () => {
    expect(janelaPadrao(new Date(2027, 0, 15))).toEqual({ de: '2026-12-16', ate: '2027-01-15' });
  });
});

describe('validarJanela', () => {
  it('exige as duas datas', () => {
    expect(validarJanela({ de: '', ate: '2026-12-06' })).toMatch(/inicial/);
    expect(validarJanela({ de: '2026-12-01', ate: '' })).toMatch(/final/);
  });

  it('recusa período invertido', () => {
    expect(validarJanela({ de: '2026-12-06', ate: '2026-12-01' })).toMatch(/depois/);
  });

  it('aceita um único dia', () => {
    expect(validarJanela({ de: '2026-12-06', ate: '2026-12-06' })).toBeNull();
  });
});

describe('intervaloParaRpc', () => {
  it('recorta em dia local, não em UTC — o dia escolhido entra inteiro', () => {
    const r = intervaloParaRpc({ de: '2026-10-28', ate: '2026-10-28' })!;
    expect(new Date(r._from).getTime()).toBe(new Date(2026, 9, 28, 0, 0, 0, 0).getTime());
    expect(new Date(r._to).getTime()).toBe(new Date(2026, 9, 28, 23, 59, 59, 999).getTime());
  });

  it('devolve null para janela inválida, em vez de consultar errado', () => {
    expect(intervaloParaRpc({ de: '2026-12-06', ate: '2026-12-01' })).toBeNull();
    expect(intervaloParaRpc({ de: '', ate: '' })).toBeNull();
  });
});
