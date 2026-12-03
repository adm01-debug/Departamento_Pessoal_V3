import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

const listFactors = vi.fn();
const challengeAndVerify = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      mfa: { listFactors: () => listFactors(), challengeAndVerify: (args: unknown) => challengeAndVerify(args) },
    },
  },
}));

import { useStepUpMfa, isAal2Required, AAL2_REQUIRED_CODE } from '@/hooks/useStepUpMfa';
import { EdgeFunctionInvokeError } from '@/services/edgeFunctionsService';

describe('etapa 310 — useStepUpMfa', () => {
  beforeEach(() => {
    listFactors.mockReset();
    challengeAndVerify.mockReset();
  });

  it('abre o desafio quando existe fator TOTP verificado', async () => {
    listFactors.mockResolvedValue({ data: { totp: [{ id: 'f1', status: 'verified' }] } });
    const { result } = renderHook(() => useStepUpMfa());
    let opened = false;
    await act(async () => {
      opened = await result.current.begin();
    });
    expect(opened).toBe(true);
    expect(result.current.pending).toBe(true);
    expect(result.current.noEnrolledFactor).toBe(false);
  });

  it('sinaliza conta sem segundo fator em vez de abrir desafio vazio', async () => {
    listFactors.mockResolvedValue({ data: { totp: [{ id: 'f1', status: 'unverified' }] } });
    const { result } = renderHook(() => useStepUpMfa());
    let opened = true;
    await act(async () => {
      opened = await result.current.begin();
    });
    expect(opened).toBe(false);
    expect(result.current.pending).toBe(false);
    expect(result.current.noEnrolledFactor).toBe(true);
  });

  it('verifica o código e fecha o desafio; código inválido mostra erro', async () => {
    listFactors.mockResolvedValue({ data: { totp: [{ id: 'f1', status: 'verified' }] } });
    challengeAndVerify.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({
      error: new Error('invalid'),
    });
    const { result } = renderHook(() => useStepUpMfa());
    await act(async () => {
      await result.current.begin();
    });
    let ok = false;
    await act(async () => {
      ok = await result.current.verify('123 456');
    });
    expect(ok).toBe(true);
    expect(result.current.pending).toBe(false);
    expect(challengeAndVerify).toHaveBeenCalledWith({ factorId: 'f1', code: '123456' });

    await act(async () => {
      await result.current.begin();
    });
    await act(async () => {
      ok = await result.current.verify('000000');
    });
    expect(ok).toBe(false);
    expect(result.current.error).toMatch(/inválido/i);
  });

  it('reconhece o código AAL2_REQUIRED da edge', () => {
    expect(isAal2Required(new EdgeFunctionInvokeError('x', { status: 403, code: AAL2_REQUIRED_CODE }))).toBe(true);
    expect(isAal2Required(new EdgeFunctionInvokeError('x', { status: 403, code: 'OUTRO' }))).toBe(false);
    expect(isAal2Required(new Error('rede'))).toBe(false);
  });
});
