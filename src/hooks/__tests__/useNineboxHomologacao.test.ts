import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { listarMock, authState } = vi.hoisted(() => ({
  listarMock: vi.fn(),
  authState: { value: { isAdmin: true, isReady: true } },
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { listarNineboxHomologacao: listarMock },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => authState.value }));
vi.mock('@/hooks/useNow', () => ({ useNow: () => new Date('2026-12-09T12:00:00Z').getTime() }));

import { useNineboxHomologacao } from '../useNineboxHomologacao';

const VIGENTE = {
  user_id: 'u1',
  habilitado: true,
  criado_em: '2026-12-01T00:00:00Z',
  expira_em: '2026-12-31T00:00:00Z',
};
const VENCIDA = {
  user_id: 'u2',
  habilitado: true,
  criado_em: '2026-01-01T00:00:00Z',
  expira_em: '2026-02-01T00:00:00Z',
};
const DESABILITADA = {
  user_id: 'u3',
  habilitado: false,
  criado_em: '2026-01-01T00:00:00Z',
  expira_em: '2027-01-01T00:00:00Z',
};

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.value = { isAdmin: true, isReady: true };
  listarMock.mockResolvedValue({ linhas: [VIGENTE, VENCIDA, DESABILITADA] });
});

describe('useNineboxHomologacao', () => {
  it('lê pela edge e classifica vigente, vencida e desabilitada', async () => {
    const { result } = renderHook(() => useNineboxHomologacao(), { wrapper });
    await waitFor(() => expect(result.current.permissoes).toHaveLength(3));

    expect(result.current.vigentes).toBe(1);
    expect(result.current.vencidas).toBe(1);
    expect(result.current.permissoes[2]).toMatchObject({ vigente: false, vencida: false });
  });

  it('sem papel admin não consulta: a tabela não tem policy para o usuário', () => {
    authState.value = { isAdmin: false, isReady: true };
    const { result } = renderHook(() => useNineboxHomologacao(), { wrapper });
    expect(listarMock).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });

  it('erro de leitura não vira lista vazia silenciosa', async () => {
    listarMock.mockRejectedValue(new Error('Não foi possível ler as permissões de homologação'));
    const { result } = renderHook(() => useNineboxHomologacao(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.erro).toBeTruthy();
    expect(result.current.permissoes).toHaveLength(0);
  });

  it('não expõe caminho de escrita: conceder e revogar exigem policy que a tabela não tem', () => {
    const { result } = renderHook(() => useNineboxHomologacao(), { wrapper });
    for (const chave of Object.keys(result.current)) {
      expect(chave).not.toMatch(/conceder|revogar|criar|editar|excluir|salvar|insert|update|delete|upsert/i);
    }
  });
});
