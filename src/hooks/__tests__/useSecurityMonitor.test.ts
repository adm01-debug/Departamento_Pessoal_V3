import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const { mockOnAuthStateChange, mockSignOut } = vi.hoisted(() => {
  const mockOnAuthStateChange = vi.fn().mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
  const mockSignOut = vi.fn().mockResolvedValue({});
  return { mockOnAuthStateChange, mockSignOut };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { onAuthStateChange: mockOnAuthStateChange, signOut: mockSignOut },
  },
}));

vi.mock('@/lib/queryClient', () => ({
  queryClient: { clear: vi.fn(), removeQueries: vi.fn() },
}));

const { mockEnviarOuGuardar, mockLimparSessaoLocal } = vi.hoisted(() => ({
  mockEnviarOuGuardar: vi.fn(),
  mockLimparSessaoLocal: vi.fn(),
}));
vi.mock('@/lib/sessaoLocal', () => ({
  SESSION_FP_KEY: 'dp_session_fp',
  comPrazo: (p: Promise<unknown>) => p,
  enviarOuGuardarBatidas: mockEnviarOuGuardar,
  limparSessaoLocal: mockLimparSessaoLocal,
}));

import { useSecurityMonitor } from '../useSecurityMonitor';

describe('useSecurityMonitor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    });
  });

  it('subscribes to auth state changes on mount', () => {
    renderHook(() => useSecurityMonitor());
    expect(mockOnAuthStateChange).toHaveBeenCalledWith(expect.any(Function));
  });

  it('unsubscribes on unmount', () => {
    const unsubscribe = vi.fn();
    mockOnAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe } },
    });
    const { unmount } = renderHook(() => useSecurityMonitor());
    unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('does nothing when session has no user', () => {
    let capturedCallback: Function;
    mockOnAuthStateChange.mockImplementation((cb: Function) => {
      capturedCallback = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    renderHook(() => useSecurityMonitor());
    capturedCallback!('SIGNED_OUT', null);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('stores session fingerprint on first auth', () => {
    let capturedCallback: Function;
    mockOnAuthStateChange.mockImplementation((cb: Function) => {
      capturedCallback = cb;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });
    renderHook(() => useSecurityMonitor());
    capturedCallback!('SIGNED_IN', { user: { id: 'user-1' } });
    expect(sessionStorage.getItem('dp_session_fp')).toBeTruthy();
  });

  describe('impressão digital da sessão', () => {
    const sessao = { user: { id: 'user-1' } };
    const montar = () => {
      let cb: Function = () => undefined;
      mockOnAuthStateChange.mockImplementation((fn: Function) => {
        cb = fn;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      });
      renderHook(() => useSecurityMonitor());
      return (evento: string, s: unknown) => cb(evento, s);
    };

    beforeEach(() => mockEnviarOuGuardar.mockResolvedValue(0));
    afterEach(() => vi.restoreAllMocks());

    it('trocar de monitor não derruba a sessão', async () => {
      const emitir = montar();
      const largura = vi.spyOn(screen, 'width', 'get').mockReturnValue(1366);
      emitir('SIGNED_IN', sessao);
      largura.mockReturnValue(1920);
      emitir('TOKEN_REFRESHED', sessao);
      await Promise.resolve();
      expect(mockEnviarOuGuardar).not.toHaveBeenCalled();
      expect(mockSignOut).not.toHaveBeenCalled();
    });

    it('valor gravado pela versão anterior é regravado, sem derrubar quem já estava logado', () => {
      sessionStorage.setItem('dp_session_fp', '-abc123');
      montar()('INITIAL_SESSION', sessao);
      expect(mockEnviarOuGuardar).not.toHaveBeenCalled();
      expect(sessionStorage.getItem('dp_session_fp')).toMatch(/^v2:/);
    });

    it('outro navegador ainda encerra: envia as batidas, revoga e só então limpa, uma vez', async () => {
      let liberarEnvio: (n: number) => void = () => undefined;
      mockEnviarOuGuardar.mockReturnValue(new Promise<number>((r) => (liberarEnvio = r)));
      const emitir = montar();
      emitir('SIGNED_IN', sessao);
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('outro-navegador');
      emitir('TOKEN_REFRESHED', sessao);
      emitir('TOKEN_REFRESHED', sessao);
      await Promise.resolve();
      expect(mockSignOut).not.toHaveBeenCalled();

      liberarEnvio(0);
      await vi.waitFor(() => expect(mockLimparSessaoLocal).toHaveBeenCalledTimes(1));
      expect(mockEnviarOuGuardar).toHaveBeenCalledTimes(1);
      expect(mockSignOut).toHaveBeenCalledTimes(1);
    });
  });

  it('returns undefined (renders without error)', () => {
    const { result } = renderHook(() => useSecurityMonitor());
    expect(result.current).toBeUndefined();
  });
});
