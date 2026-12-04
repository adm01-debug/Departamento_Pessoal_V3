import { describe, it, expect } from 'vitest';
import { ErroConsultaSupabase, unwrap, unwrapCount, unwrapNullable } from '../supabaseResult';

describe('supabaseResult (etapa 072)', () => {
  it('unwrap devolve os dados quando não há erro', () => {
    expect(unwrap({ data: [{ id: 1 }], error: null })).toEqual([{ id: 1 }]);
  });

  it('unwrap lança em vez de devolver null — é isso que faz a tela mostrar erro e não zero', () => {
    const erro = { message: 'permission denied for table folhas_pagamento', code: '42501' };
    expect(() => unwrap({ data: null, error: erro })).toThrow(ErroConsultaSupabase);
    try {
      unwrap({ data: null, error: erro }, 'dashboard:folhas');
    } catch (e) {
      const erroCapturado = e as ErroConsultaSupabase;
      expect(erroCapturado.code).toBe('42501');
      expect(erroCapturado.message).toContain('dashboard:folhas');
      expect(erroCapturado.message).toContain('permission denied');
    }
  });

  it('unwrap trata resposta sem erro e sem dado como falha (nunca vira zero)', () => {
    expect(() => unwrap({ data: null, error: null })).toThrow(/resposta sem dados/);
  });

  it('unwrapNullable preserva o null legítimo de maybeSingle', () => {
    expect(unwrapNullable({ data: null, error: null })).toBeNull();
    expect(() => unwrapNullable({ data: null, error: { message: 'boom' } })).toThrow(ErroConsultaSupabase);
  });

  it('unwrapCount lança em erro em vez de relatar contagem zero', () => {
    expect(unwrapCount({ count: 7, error: null })).toBe(7);
    expect(() => unwrapCount({ count: null, error: { message: 'boom' } })).toThrow(ErroConsultaSupabase);
  });

  it('unwrapCount recusa contagem ausente sem erro', () => {
    expect(() => unwrapCount({ count: null, error: null })).toThrow(/sem contagem/);
  });
});
