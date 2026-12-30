import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useCalculoFolha } from '../useCalculoFolha';

const mockProcessar = vi.fn();
const mockFolhaItemUpsert = vi.fn(() => ({
  select: () => ({
    single: () => Promise.resolve({ data: { id: 'item-1' }, error: null }),
  }),
}));

vi.mock('@/utils/folhaCalc', () => ({
  folhaCalc: {
    processar: (...args: unknown[]) => mockProcessar(...args),
  },
}));

vi.mock('@/services/folha/calculoLoteService', () => ({
  calculoLoteService: {
    processarLote: vi.fn().mockResolvedValue({ success: 5, errors: 0 }),
  },
}));

vi.mock('@/services/folha/parametrosFolhaService', () => ({
  parametrosFolhaService: {
    percentualNoturno: vi.fn().mockResolvedValue(20),
    divisores: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'folhas_pagamento') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: () => Promise.resolve({ data: { id: 'folha-1' }, error: null }),
                }),
              }),
            }),
          }),
          insert: () => ({
            select: () => ({
              single: () => Promise.resolve({ data: { id: 'folha-new' }, error: null }),
            }),
          }),
        };
      }
      if (table === 'folha_itens') {
        return {
          upsert: mockFolhaItemUpsert,
        };
      }
      if (table === 'folha_auditoria') {
        return {
          insert: () => Promise.resolve({ error: null }),
        };
      }
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: () => Promise.resolve({ data: null, error: null }),
      };
      return chain;
    },
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe('useCalculoFolha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFolhaItemUpsert.mockImplementation(() => ({
      select: () => ({
        single: () => Promise.resolve({ data: { id: 'item-1' }, error: null }),
      }),
    }));
    mockProcessar.mockReturnValue({
      proventos: 3000,
      descontos: 373.41,
      liquido: 2626.59,
      inss: 373.41,
      irrf: 0,
      fgts: 240,
      detalheEventos: [],
    });
  });

  it('starts with resultado null and isCalculando false', () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    expect(result.current.resultado).toBeNull();
    expect(result.current.isCalculando).toBe(false);
  });

  it('exposes executarCalculo function', () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });
    expect(typeof result.current.executarCalculo).toBe('function');
  });

  it('exposes executarCalculoLote function', () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });
    expect(typeof result.current.executarCalculoLote).toBe('function');
  });

  it('aplica o percentual de noturno configurado e repassa os params recebidos', async () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    await act(async () => {
      await result.current.executarCalculo({
        colaboradorId: 'c1',
        empresaId: 'e1',
        competencia: '2026-01',
        salarioBase: 3000,
        params: { horasNoturnas: 10, percentualNoturno: 40 },
      });
    });

    // Percentual informado no params vence a leitura da configuração.
    expect(mockProcessar).toHaveBeenCalledWith(3000, {
      horasNoturnas: 10,
      percentualNoturno: 40,
      jornada: 220,
      competencia: '2026-01',
    });
  });

  it('cai em 20% quando não há percentual configurado nem nos params', async () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    await act(async () => {
      await result.current.executarCalculo({
        colaboradorId: 'c1',
        empresaId: 'e1',
        competencia: '2026-01',
        salarioBase: 3000,
      });
    });

    // Sem params, o hook injeta o piso legal em vez de deixar o motor decidir.
    expect(mockProcessar).toHaveBeenCalledWith(3000, {
      percentualNoturno: 20,
      jornada: 220,
      competencia: '2026-01',
    });
  });

  it('sets resultado after successful calculation', async () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    await act(async () => {
      await result.current.executarCalculo({
        colaboradorId: 'c1',
        empresaId: 'e1',
        competencia: '2026-01',
        salarioBase: 3000,
      });
    });

    expect(result.current.resultado).not.toBeNull();
    expect(result.current.resultado?.liquido).toBe(2626.59);
  });

  it('shows success toast on completion', async () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    await act(async () => {
      await result.current.executarCalculo({
        colaboradorId: 'c1',
        empresaId: 'e1',
        competencia: '2026-01',
        salarioBase: 3000,
      });
    });

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalled();
    });
  });

  it('uses the compound database conflict target when persisting an item', async () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    await act(async () => {
      await result.current.executarCalculo({
        colaboradorId: 'c1',
        empresaId: 'e1',
        competencia: '2026-01',
        salarioBase: 3000,
      });
    });

    expect(mockFolhaItemUpsert).toHaveBeenCalledWith(
      expect.objectContaining({ folha_id: 'folha-1', colaborador_id: 'c1' }),
      { onConflict: 'folha_id,colaborador_id' }
    );
  });

  it('resetResultado clears resultado', async () => {
    const { result } = renderHook(() => useCalculoFolha(), { wrapper });

    await act(async () => {
      await result.current.executarCalculo({
        colaboradorId: 'c1',
        empresaId: 'e1',
        competencia: '2026-01',
        salarioBase: 3000,
      });
    });

    act(() => {
      result.current.resetResultado();
    });

    expect(result.current.resultado).toBeNull();
  });
});
