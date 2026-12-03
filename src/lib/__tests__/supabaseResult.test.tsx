// Etapa 072 — o helper que faz consulta falha falhar de verdade.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { PostgrestError } from '@supabase/supabase-js';
import { unwrap, unwrapCount, mensagemErroConsulta } from '@/lib/supabaseResult';
import { EstadoErroConsulta } from '@/components/ui/estado-erro-consulta';

const ERRO = { message: 'permission denied for table folhas_pagamento', code: '42501' } as PostgrestError;

describe('supabaseResult (etapa 072)', () => {
  describe('unwrap', () => {
    it('lança o error da consulta em vez de devolver null', () => {
      expect(() => unwrap({ data: null, error: ERRO })).toThrow(ERRO.message);
    });

    it('preserva code/message do PostgrestError lançado', () => {
      try {
        unwrap({ data: null, error: ERRO });
        expect.unreachable('deveria ter lançado');
      } catch (e) {
        expect(e).toBe(ERRO);
        expect((e as PostgrestError).code).toBe('42501');
      }
    });

    it('devolve data quando não há error', () => {
      expect(unwrap({ data: [{ id: 1 }], error: null })).toEqual([{ id: 1 }]);
    });

    it('devolve null quando a consulta deu certo e data é null', () => {
      expect(unwrap({ data: null, error: null })).toBeNull();
    });
  });

  describe('unwrapCount', () => {
    it('lança o error da contagem', () => {
      expect(() => unwrapCount({ count: null, error: ERRO })).toThrow(ERRO.message);
    });

    it('devolve o count e cai para 0 quando vem null sem erro', () => {
      expect(unwrapCount({ count: 7, error: null })).toBe(7);
      expect(unwrapCount({ count: null, error: null })).toBe(0);
    });
  });

  describe('mensagemErroConsulta', () => {
    it('usa a mensagem do erro e cai no padrão quando não há', () => {
      expect(mensagemErroConsulta(ERRO)).toBe(ERRO.message);
      expect(mensagemErroConsulta(undefined)).toBe('Não foi possível carregar os dados.');
      expect(mensagemErroConsulta(new Error('   '), 'falhou')).toBe('falhou');
    });
  });
});

describe('EstadoErroConsulta (etapa 072)', () => {
  it('não renderiza lista nem contador — só mensagem e ação', () => {
    render(<EstadoErroConsulta titulo="Falha ao carregar dados" erro={ERRO} />);

    expect(screen.getByTestId('estado-erro-consulta')).toBeInTheDocument();
    expect(screen.getByText('Falha ao carregar dados')).toBeInTheDocument();
    expect(screen.getByText(ERRO.message)).toBeInTheDocument();
    // Sem botão de tentar de novo quando não há refetch — e sem "nenhum registro".
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/nenhum/i)).toBeNull();
  });

  it('chama onTentarNovamente ao clicar', async () => {
    const onTentarNovamente = vi.fn();
    render(<EstadoErroConsulta titulo="Falha" onTentarNovamente={onTentarNovamente} />);

    await userEvent.click(screen.getByRole('button', { name: /tentar novamente/i }));
    expect(onTentarNovamente).toHaveBeenCalledTimes(1);
  });
});
