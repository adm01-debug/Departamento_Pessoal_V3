import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const listarMock = vi.hoisted(() => vi.fn());

vi.mock('@/services', () => ({
  feriasService: { listSolicitacoes: (...a: unknown[]) => listarMock(...a) },
}));

vi.mock('../useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

import { useFeriasCursor } from '../useFeriasCursor';

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const linha = (id: string) => ({
  id,
  colaborador_id: 'c1',
  empresa_id: 'emp-1',
  data_inicio: '2026-12-01',
  data_fim: '2026-12-30',
  status: 'solicitada',
  created_at: '2026-11-01',
});

describe('useFeriasCursor', () => {
  beforeEach(() => {
    listarMock.mockReset();
    // segunda p?gina pedida por `loadMore`: a query de cursor n?o refaz a chamada
    listarMock.mockResolvedValue({ data: [], count: 0, nextCursor: null, hasMore: false });
  });

  it('carrega a primeira p?gina e anexa a segunda com loadMore', async () => {
    listarMock.mockResolvedValueOnce({
      data: [linha('f1'), linha('f2')],
      count: 3,
      nextCursor: 'cursor-2',
      hasMore: true,
    });
    listarMock.mockResolvedValueOnce({ data: [linha('f3')], count: 3, nextCursor: null, hasMore: false });

    const { result } = renderHook(() => useFeriasCursor({ limit: 2 }), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(result.current.hasMore).toBe(true);

    await act(async () => {
      await result.current.loadMore();
    });

    // acumula em vez de substituir
    await waitFor(() => expect(result.current.data.map((f) => f.id)).toEqual(['f1', 'f2', 'f3']));
    expect(result.current.hasMore).toBe(false);
    expect(listarMock.mock.calls[0][0]).toBe('emp-1');
  });

  it('n?o pede a pr?xima p?gina quando a atual veio incompleta', async () => {
    listarMock.mockResolvedValue({ data: [linha('f1')], count: 1, nextCursor: null, hasMore: false });

    const { result } = renderHook(() => useFeriasCursor({ limit: 2 }), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(1));
    // d? tempo de uma eventual segunda chamada de busca aparecer
    await new Promise((r) => setTimeout(r, 20));

    await act(async () => {
      await result.current.loadMore();
    });

    expect(result.current.hasMore).toBe(false);
    const comCursor = listarMock.mock.calls.filter((c) => (c[1] as { cursor?: string }).cursor);
    expect(comCursor.map((c) => (c[1] as { cursor?: string }).cursor)).toEqual([]);
  });
});
