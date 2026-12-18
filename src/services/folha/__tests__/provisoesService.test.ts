import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)), rpc: mockRpc },
}));

import { provisoesService } from '../provisoesService';

function makeColabChain(data: unknown[] | null, error: unknown = null) {
  const result = { data, error };
  const eq2 = vi.fn().mockResolvedValue(result);
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  const select = vi.fn().mockReturnValue({ eq: eq1 });
  return { select };
}

function makeUpsertChain(error: unknown = null) {
  const upsert = vi.fn().mockResolvedValue({ data: null, error });
  return { upsert };
}

describe('provisoesService.calcularProvisoesMensais', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: [], error: null });
  });

  /** Colaboradores vem do RPC de RH (salario real); `status` filtra em JS. */
  function mockColaboradores(data: unknown[] | null, error: unknown = null) {
    mockRpc.mockResolvedValue({
      data: data?.map((c) => ({ status: 'ativo', ...(c as object) })) ?? data,
      error,
    });
  }

  it('returns undefined when no colaboradores found', async () => {
    mockColaboradores(null);
    const result = await provisoesService.calcularProvisoesMensais('emp-1', '2024-07');
    expect(result).toBeUndefined();
  });

  it('returns true when colaboradores is empty array', async () => {
    mockColaboradores([]);
    mockFrom.mockImplementation(() => makeUpsertChain());
    const result = await provisoesService.calcularProvisoesMensais('emp-1', '2024-07');
    expect(result).toBe(true);
  });

  it('processes colaboradores and returns true', async () => {
    const colaboradores = [
      { id: 'c1', salario_base: 3000, nome_completo: 'Ana' },
      { id: 'c2', salario_base: 5000, nome_completo: 'Bob' },
    ];
    let upsertCalled = 0;
    mockColaboradores(colaboradores);
    mockFrom.mockImplementation((table: string) => {
      if (table === 'provisoes_folha') {
        upsertCalled++;
        return makeUpsertChain();
      }
      return makeUpsertChain();
    });
    const result = await provisoesService.calcularProvisoesMensais('emp-1', '2024-07');
    expect(result).toBe(true);
    expect(upsertCalled).toBe(2);
  });

  it('upserts correct provisão values for a 3000 salary', async () => {
    const colaboradores = [{ id: 'c1', salario_base: 3000, nome_completo: 'Test' }];
    let capturedUpsert: unknown = null;
    mockColaboradores(colaboradores);
    mockFrom.mockImplementation((table: string) => {
      if (table === 'provisoes_folha') {
        const upsert = vi
          .fn()
          .mockImplementation(
            (data: { valor_13_salario?: number; valor_ferias?: number; encargos_provisao?: number }) => {
              capturedUpsert = data;
              return Promise.resolve({ data: null, error: null });
            }
          );
        return { upsert };
      }
      return makeUpsertChain();
    });
    await provisoesService.calcularProvisoesMensais('emp-1', '2024-07');
    expect(capturedUpsert).not.toBeNull();
    const upsertPayload = capturedUpsert as {
      valor_13_salario: number;
      valor_ferias: number;
      encargos_provisao: number;
    };
    expect(upsertPayload.valor_13_salario).toBeCloseTo(250, 1);
    expect(upsertPayload.valor_ferias).toBeCloseTo(333.33, 1);
    expect(upsertPayload.encargos_provisao).toBeGreaterThan(0);
  });

  it('queries colaboradores via RPC de RH with empresa_id', async () => {
    mockColaboradores(null);
    await provisoesService.calcularProvisoesMensais('emp-2', '2024-07');
    expect(mockRpc).toHaveBeenCalledWith('rpc_colaboradores_rh', { _empresa_id: 'emp-2' });
  });

  it('handles colaborador with no salario_base (defaults to 0)', async () => {
    const colaboradores = [{ id: 'c1', salario_base: null, nome_completo: 'Zero' }];
    mockColaboradores(colaboradores);
    mockFrom.mockImplementation(() => makeUpsertChain());
    const result = await provisoesService.calcularProvisoesMensais('emp-1', '2024-07');
    expect(result).toBe(true);
  });
});
