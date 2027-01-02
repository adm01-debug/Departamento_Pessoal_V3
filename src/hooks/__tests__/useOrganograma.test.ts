import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

import { useOrganograma } from '../useOrganograma';

function buildChain(data: unknown) {
  const chain: Record<string, unknown> = {};
  chain.select = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.eq = vi.fn().mockReturnValue(chain);
  // lerTodasAsPaginas pagina com `.range()` — sem ele a query rejeita e a
  // árvore sai vazia.
  chain.range = vi.fn().mockReturnValue(chain);
  chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve({ data, error: null }).then(fn);
  chain.catch = (fn: (v?: unknown) => unknown) => Promise.resolve({ data, error: null }).catch(fn);
  chain.finally = (fn: (v?: unknown) => unknown) => Promise.resolve({ data, error: null }).finally(fn);
  return chain;
}

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useOrganograma', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockImplementation((table: string) => {
      if (table === 'departamentos') return buildChain([]);
      if (table === 'v_colaboradores_pii_projetada') return buildChain([]);
      return buildChain([]);
    });
  });

  it('returns empty dados initially', async () => {
    const { result } = renderHook(() => useOrganograma(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.dados).toEqual([]);
  });

  it('queries departamentos table', async () => {
    const { result } = renderHook(() => useOrganograma(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockFrom).toHaveBeenCalledWith('departamentos');
  });

  it('queries colaboradores table', async () => {
    const { result } = renderHook(() => useOrganograma(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(mockFrom).toHaveBeenCalledWith('v_colaboradores_pii_projetada');
  });

  it('builds hierarchical structure from departamentos', async () => {
    const deps = [
      { id: 'd1', nome: 'TI', departamento_pai_id: null },
      { id: 'd2', nome: 'Backend', departamento_pai_id: 'd1' },
    ];
    const cols = [{ id: 'c1', nome_completo: 'Dev', departamento: 'TI', email: null, foto_url: null }];

    mockFrom.mockImplementation((table: string) => {
      if (table === 'departamentos') return buildChain(deps);
      if (table === 'v_colaboradores_pii_projetada') return buildChain(cols);
      return buildChain([]);
    });

    const { result } = renderHook(() => useOrganograma(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.dados).toHaveLength(1);
    expect(result.current.dados[0].nome).toBe('TI');
    expect(result.current.dados[0].sub_departamentos).toHaveLength(1);
    expect(result.current.dados[0].colaboradores).toHaveLength(1);
  });

  it('filtra departamentos pela empresa selecionada (E069)', async () => {
    const chains: Record<string, ReturnType<typeof buildChain>> = {};
    mockFrom.mockImplementation((table: string) => {
      chains[table] = buildChain([]);
      return chains[table];
    });
    const { result } = renderHook(() => useOrganograma(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(chains.departamentos.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
    expect(chains.v_colaboradores_pii_projetada.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('exposes refetch function', async () => {
    const { result } = renderHook(() => useOrganograma(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(typeof result.current.refetch).toBe('function');
  });
});
