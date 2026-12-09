import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * Regras provadas:
 *  1. abrir a trilha é um acesso registrado, então nada é lido na montagem —
 *     a leitura só sai quando o admin pede;
 *  2. dado bancário aparece sempre mascarado, inclusive para admin;
 *  3. sem papel admin a leitura não é oferecida;
 *  4. erro de leitura não é apresentado como "nenhum acesso registrado"
 *     (`vazia` só é verdade quando a consulta terminou com sucesso);
 *  5. o hook não expõe caminho de escrita.
 */

const { listarMock, authState } = vi.hoisted(() => ({
  listarMock: vi.fn(),
  authState: { value: { isAdmin: true, isReady: true } },
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { listarAcessoBancario: listarMock },
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => authState.value }));

import { useAcessoBancarioAuditoria } from '../useAcessoBancarioAuditoria';

const LINHA = {
  id: 'ab-1',
  action: 'VIEW_DECRYPTED',
  table_name: 'contas_bancarias',
  record_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  campos: ['agencia', 'conta'],
  ip_address: '203.0.113.42',
  user_id: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
  created_at: '2026-12-01T10:00:00Z',
};

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client }, children);
}

beforeEach(() => {
  vi.clearAllMocks();
  authState.value = { isAdmin: true, isReady: true };
  listarMock.mockResolvedValue({ linhas: [LINHA] });
});

describe('useAcessoBancarioAuditoria', () => {
  it('não lê nada ao montar: abrir a trilha gera registro de acesso', () => {
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    expect(result.current.aberta).toBe(false);
    expect(listarMock).not.toHaveBeenCalled();
    expect(result.current.linhas).toHaveLength(0);
    expect(result.current.vazia).toBe(false);
  });

  it('lê pela edge só depois do pedido explícito', async () => {
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    act(() => result.current.abrir());
    await waitFor(() => expect(result.current.linhas).toHaveLength(1));
    expect(listarMock).toHaveBeenCalledTimes(1);
  });

  it('mascara registro e IP mesmo para administrador', async () => {
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    act(() => result.current.abrir());
    await waitFor(() => expect(result.current.linhas).toHaveLength(1));

    const linha = result.current.linhas[0];
    expect(linha.record_id_mascarado).not.toContain('7c9e6679');
    expect(linha.record_id_mascarado).toMatch(/0ae7$/);
    expect(linha.ip_mascarado).not.toContain('203.0');
    expect(linha.autor_mascarado).toBe('aaaaaaaa…');
    // O valor cru continua na linha (veio do servidor), mas a tela usa os
    // campos mascarados — ver o teste da página.
    expect(linha.record_id).toBe(LINHA.record_id);
  });

  it('sem papel admin não oferece a leitura', () => {
    authState.value = { isAdmin: false, isReady: true };
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    expect(result.current.podeAbrir).toBe(false);
    act(() => result.current.abrir());
    expect(listarMock).not.toHaveBeenCalled();
  });

  it('trilha vazia é afirmada só quando a leitura terminou bem', async () => {
    listarMock.mockResolvedValue({ linhas: [] });
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    act(() => result.current.abrir());
    await waitFor(() => expect(result.current.vazia).toBe(true));
    expect(result.current.isError).toBe(false);
  });

  it('erro de leitura não é lido como trilha vazia', async () => {
    listarMock.mockRejectedValue(new Error('A consulta não foi entregue porque o registro do acesso falhou'));
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    act(() => result.current.abrir());
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.vazia).toBe(false);
    expect(result.current.erro).toBeTruthy();
  });

  it('não expõe caminho de escrita', () => {
    const { result } = renderHook(() => useAcessoBancarioAuditoria(), { wrapper });
    for (const chave of Object.keys(result.current)) {
      expect(chave).not.toMatch(/criar|editar|excluir|apagar|remover|salvar|gravar|insert|update|delete|upsert/i);
    }
  });
});
