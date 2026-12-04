import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const listFactors = vi.fn();
const challengeAndVerify = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      mfa: {
        listFactors: () => listFactors(),
        challengeAndVerify: (args: unknown) => challengeAndVerify(args),
      },
    },
  },
}));

vi.mock('@/services/loggerService', () => ({
  loggerService: { warn: vi.fn(), error: vi.fn() },
}));

import { useStepUpMfa } from '../useStepUpMfa';

describe('useStepUpMfa', () => {
  beforeEach(() => {
    listFactors.mockReset();
    challengeAndVerify.mockReset();
  });

  it('não abre o desafio quando a sessão não tem fator inscrito', async () => {
    listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
    const { result } = renderHook(() => useStepUpMfa());

    let retorno: string | undefined;
    await act(async () => {
      retorno = await result.current.elevar();
    });

    expect(retorno).toBe('sem-fator');
    expect(result.current.state.aberto).toBe(false);
  });

  it('ignora fator não verificado', async () => {
    listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f1', status: 'unverified' }] },
      error: null,
    });
    const { result } = renderHook(() => useStepUpMfa());

    let retorno: string | undefined;
    await act(async () => {
      retorno = await result.current.elevar();
    });

    expect(retorno).toBe('sem-fator');
  });

  it('abre o desafio com o fator verificado e guarda a ação para refazer', async () => {
    listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f1', status: 'verified' }] },
      error: null,
    });
    const refazer = vi.fn();
    const { result } = renderHook(() => useStepUpMfa());

    let retorno: string | undefined;
    await act(async () => {
      retorno = await result.current.elevar(refazer);
    });

    expect(retorno).toBe('ok');
    expect(result.current.state.aberto).toBe(true);
    expect(result.current.state.fatorId).toBe('f1');
    expect(result.current.state.aoConcluir).toBe(refazer);
  });

  it('confirma o código, fecha o desafio e refaz a ação original', async () => {
    listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f1', status: 'verified' }] },
      error: null,
    });
    challengeAndVerify.mockResolvedValue({ error: null });
    const refazer = vi.fn();
    const { result } = renderHook(() => useStepUpMfa());

    await act(async () => {
      await result.current.elevar(refazer);
    });
    act(() => result.current.alterarCodigo('123 456'));
    await act(async () => {
      await result.current.confirmar();
    });

    expect(challengeAndVerify).toHaveBeenCalledWith({ factorId: 'f1', code: '123456' });
    expect(refazer).toHaveBeenCalledTimes(1);
    expect(result.current.state.aberto).toBe(false);
  });

  it('mostra erro e limpa o código quando o TOTP é recusado', async () => {
    listFactors.mockResolvedValue({
      data: { totp: [{ id: 'f1', status: 'verified' }] },
      error: null,
    });
    challengeAndVerify.mockResolvedValue({ error: new Error('invalid') });
    const refazer = vi.fn();
    const { result } = renderHook(() => useStepUpMfa());

    await act(async () => {
      await result.current.elevar(refazer);
    });
    act(() => result.current.alterarCodigo('000000'));
    await act(async () => {
      await result.current.confirmar();
    });

    expect(refazer).not.toHaveBeenCalled();
    expect(result.current.state.aberto).toBe(true);
    expect(result.current.state.erro).toMatch(/inválido ou expirado/);
    expect(result.current.state.codigo).toBe('');
    expect(result.current.state.enviando).toBe(false);
  });

  it('devolve indisponivel quando a consulta de fatores falha', async () => {
    listFactors.mockRejectedValue(new Error('rede'));
    const { result } = renderHook(() => useStepUpMfa());

    let retorno: string | undefined;
    await act(async () => {
      retorno = await result.current.elevar();
    });

    expect(retorno).toBe('indisponivel');
    expect(result.current.state.aberto).toBe(false);
  });
});
