import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { documentoService } from '../documentoService';

const EMP = 'emp-test';

// ─── shared mock setup ────────────────────────────────────────────────────────

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

// Thenable chain for select → order → range → (optional eq) → await
function setupListChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const response = { data, error };
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.range = vi.fn().mockReturnValue(chain);
  chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve(response).then(fn);
  chain.catch = (fn: (v?: unknown) => unknown) => Promise.resolve(response).catch(fn);
  chain.finally = (fn: (v?: unknown) => unknown) => Promise.resolve(response).finally(fn);
  const selectFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, chain };
}

// ─── listarDocumentos ─────────────────────────────────────────────────────────

describe('documentoService.listarDocumentos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns documents without filters', async () => {
    const records = [{ id: 'd1', nome: 'Holerite Jan' }];
    setupListChain(records);
    const result = await documentoService.listarDocumentos(EMP);
    expect(result).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    const result = await documentoService.listarDocumentos(EMP);
    expect(result).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await documentoService.listarDocumentos('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('filters by colaborador_id when provided', async () => {
    const { chain } = setupListChain([]);
    await documentoService.listarDocumentos(EMP, 'col-1');
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-1');
  });

  it('applies both filters simultaneously', async () => {
    const { chain } = setupListChain([]);
    await documentoService.listarDocumentos('emp-2', 'col-2');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-2');
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-2');
  });

  it('orders by created_at descending', async () => {
    const { chain } = setupListChain([]);
    await documentoService.listarDocumentos(EMP);
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('lê a página seguinte quando a primeira volta cheia', async () => {
    const { chain } = setupListChain([]);
    const cheia = Array.from({ length: 1000 }, (_, i) => ({ id: `r${i}` }));
    const paginas = [cheia, [{ id: 'ultima' }]];
    chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve({ data: paginas.shift(), error: null }).then(fn);
    const result = await documentoService.listarDocumentos(EMP);
    expect(result).toHaveLength(1001);
    expect(chain.range).toHaveBeenNthCalledWith(1, 0, 999);
    expect(chain.range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });

  it('selects with colaborador join including id, nome_completo, cpf', async () => {
    const { selectFn } = setupListChain([]);
    await documentoService.listarDocumentos(EMP);
    expect(selectFn).toHaveBeenCalledWith(expect.stringContaining('colaborador:colaboradores'));
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(documentoService.listarDocumentos(EMP)).rejects.toBeDefined();
  });
});

// ─── listar ───────────────────────────────────────────────────────────────────

describe('documentoService.listar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns { data, total } delegating to listarDocumentos', async () => {
    const records = [{ id: 'd2' }, { id: 'd3' }];
    setupListChain(records);
    const result = await documentoService.listar({ filters: { empresa_id: EMP } });
    expect(result.data).toEqual(records);
    expect(result.total).toBe(2);
  });

  it('passes colaborador_id from filters', async () => {
    const { chain } = setupListChain([]);
    await documentoService.listar({ filters: { empresa_id: EMP, colaborador_id: 'col-5' } });
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-5');
  });

  it('passes empresa_id from filters', async () => {
    const { chain } = setupListChain([]);
    await documentoService.listar({ filters: { empresa_id: 'emp-5' } });
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-5');
  });
});
