import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const {
  mockAprovarGestor,
  mockAprovarRH,
  mockEnviarContabilidade,
  mockRejeitar,
  mockCancelar,
  mockCriarNotificacao,
  mockToastSuccess,
  mockToastError,
  mockToastWarning,
  mockToastInfo,
} = vi.hoisted(() => ({
  mockAprovarGestor: vi.fn(),
  mockAprovarRH: vi.fn(),
  mockEnviarContabilidade: vi.fn(),
  mockRejeitar: vi.fn(),
  mockCancelar: vi.fn(),
  mockCriarNotificacao: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
  mockToastWarning: vi.fn(),
  mockToastInfo: vi.fn(),
}));

vi.mock('@/services', () => ({
  feriasService: {
    aprovarGestor: mockAprovarGestor,
    aprovarRH: mockAprovarRH,
    enviarContabilidade: mockEnviarContabilidade,
    rejeitar: mockRejeitar,
    cancelar: mockCancelar,
  },
}));

const { mockUser } = vi.hoisted(() => ({ mockUser: { current: { id: 'user-1' } as { id: string } | null } }));

vi.mock('@/contexts', () => ({
  useAuth: () => ({ user: mockUser.current }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: mockUser.current }),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/hooks/useNotificacoes', () => ({
  useNotificacoes: () => ({ criarNotificacao: mockCriarNotificacao }),
}));

vi.mock('sonner', () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
    warning: mockToastWarning,
    info: mockToastInfo,
  },
}));

import { useFeriasAprovacao } from '../useFeriasAprovacao';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useFeriasAprovacao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser.current = { id: 'user-1' };
    mockCriarNotificacao.mockResolvedValue(undefined);
  });

  // Item ferias-afa-0139: sem usuário o service gravava aprovador nulo.
  it('aborta a aprovação sem gravar aprovador nulo quando não há sessão', async () => {
    mockUser.current = null;
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });
    // Este repo devolve a mensagem vazia em rejects.toThrow; captura direto.
    const capturar = async (fn: () => Promise<unknown>) => {
      try {
        await fn();
        return '';
      } catch (e) {
        return (e as Error).message;
      }
    };
    expect(await capturar(() => result.current.aprovarGestor('f1'))).toContain('Sessão expirada');
    expect(await capturar(() => result.current.aprovarRH('f1'))).toContain('Sessão expirada');
    expect(mockAprovarGestor).not.toHaveBeenCalled();
    expect(mockAprovarRH).not.toHaveBeenCalled();
  });

  it('starts with isLoading=false', () => {
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });
    expect(result.current.isLoading).toBe(false);
  });

  it('aprovarGestor calls feriasService.aprovarGestor with id and userId', async () => {
    mockAprovarGestor.mockResolvedValue({ id: 'f1' });
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.aprovarGestor('f1');
    });

    expect(mockAprovarGestor).toHaveBeenCalledWith('f1', 'emp-1', 'user-1');
  });

  it('aprovarGestor shows success toast', async () => {
    mockAprovarGestor.mockResolvedValue({ id: 'f1' });
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.aprovarGestor('f1');
    });

    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith(expect.stringContaining('gestor')));
  });

  it('aprovarRH calls feriasService.aprovarRH', async () => {
    mockAprovarRH.mockResolvedValue({ id: 'f1' });
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.aprovarRH('f1');
    });

    expect(mockAprovarRH).toHaveBeenCalledWith('f1', 'emp-1', 'user-1');
  });

  it('aprovarRH avisa quando o ponto não cobre o período da média', async () => {
    mockAprovarRH.mockResolvedValue({ pontoDesde: '2026-07-14' });
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });
    await act(async () => {
      await result.current.aprovarRH('f1');
    });
    await waitFor(() =>
      expect(mockToastWarning).toHaveBeenCalledWith(expect.stringContaining('começa em 14/07/2026'), {
        duration: 15000,
      })
    );
  });

  it('aprovarRH creates notification', async () => {
    mockAprovarRH.mockResolvedValue({ id: 'f1' });
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.aprovarRH('f1');
    });

    await waitFor(() =>
      expect(mockCriarNotificacao).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: 'ferias_aprovada',
          entidade_id: 'f1',
        })
      )
    );
  });

  it('rejeitar calls feriasService.rejeitar', async () => {
    mockRejeitar.mockResolvedValue({ id: 'f1' });
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.rejeitar('f1');
    });

    expect(mockRejeitar).toHaveBeenCalledWith('f1', 'emp-1');
    await waitFor(() => expect(mockToastWarning).toHaveBeenCalled());
  });

  it('cancelar shows info toast', async () => {
    mockCancelar.mockResolvedValue(undefined);
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.cancelar('f1');
    });

    await waitFor(() => expect(mockToastInfo).toHaveBeenCalledWith(expect.stringContaining('cancelada')));
  });

  it('enviarContabilidade shows success toast', async () => {
    mockEnviarContabilidade.mockResolvedValue(undefined);
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.enviarContabilidade('f1');
    });

    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith(expect.stringContaining('contabilidade')));
  });

  it('shows error toast on aprovarGestor failure', async () => {
    mockAprovarGestor.mockRejectedValue(new Error('server error'));
    const { result } = renderHook(() => useFeriasAprovacao(), { wrapper });

    await act(async () => {
      await result.current.aprovarGestor('f1').catch(() => {});
    });

    await waitFor(() => expect(mockToastError).toHaveBeenCalledWith(expect.stringContaining('server error')));
  });
});
