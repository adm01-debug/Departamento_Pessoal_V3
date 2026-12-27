import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { empresaService } from '../empresaService';

// ─── shared mock setup ────────────────────────────────────────────────────────

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)), rpc: mockRpc },
}));

// Helper: build select → or → order → range chain for listar
function setupListarChain(data: unknown, count: number, error: { message: string; code?: string } | null = null) {
  const rangeFn = vi.fn().mockResolvedValue({ data, count, error });
  const orderFn = vi.fn().mockReturnValue({ range: rangeFn });
  const baseQuery = { order: orderFn };
  const orFn = vi.fn().mockReturnValue(baseQuery);
  Object.assign(baseQuery, { or: orFn });
  const selectFn = vi.fn().mockReturnValue(baseQuery);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, orFn, orderFn, rangeFn };
}

// ─── empresaService.listar ────────────────────────────────────────────────────

describe('empresaService.listar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns data and total from supabase', async () => {
    const records = [{ id: 'e1', razao_social: 'Empresa A' }];
    setupListarChain(records, 1);
    const result = await empresaService.listar();
    expect(result.data).toEqual(records);
    expect(result.total).toBe(1);
  });

  it('returns empty data with total 0 when supabase returns null', async () => {
    setupListarChain(null as never, null as never);
    const result = await empresaService.listar();
    expect(result.data).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('adds or() filter when search is provided', async () => {
    const { orFn } = setupListarChain([], 0);
    await empresaService.listar({ search: 'Promo' });
    expect(orFn).toHaveBeenCalledWith(expect.stringContaining('ilike.%Promo%'));
  });

  it('search filter includes razao_social, nome_fantasia, and cnpj', async () => {
    const { orFn } = setupListarChain([], 0);
    await empresaService.listar({ search: 'test' });
    const orArg: string = vi.mocked(orFn).mock.calls[0][0];
    expect(orArg).toContain('razao_social.ilike');
    expect(orArg).toContain('nome_fantasia.ilike');
    expect(orArg).toContain('cnpj.ilike');
  });

  it('does NOT add or() filter when search is omitted', async () => {
    const { orFn } = setupListarChain([], 0);
    await empresaService.listar();
    expect(orFn).not.toHaveBeenCalled();
  });

  it('orders by razao_social ascending', async () => {
    const { orderFn } = setupListarChain([], 0);
    await empresaService.listar();
    expect(orderFn).toHaveBeenCalledWith('razao_social', { ascending: true });
  });

  it('calls range(0, 11) for first page with pageSize 12 (default)', async () => {
    const { rangeFn } = setupListarChain([], 0);
    await empresaService.listar({ page: 1 });
    expect(rangeFn).toHaveBeenCalledWith(0, 11);
  });

  it('calls range(12, 23) for page 2 with default pageSize 12', async () => {
    const { rangeFn } = setupListarChain([], 0);
    await empresaService.listar({ page: 2 });
    expect(rangeFn).toHaveBeenCalledWith(12, 23);
  });

  it('throws on DB error', async () => {
    setupListarChain([], 0, { message: 'DB fail' });
    await expect(empresaService.listar()).rejects.toBeDefined();
  });

  it('selects with count:exact', async () => {
    const { selectFn } = setupListarChain([], 0);
    await empresaService.listar();
    expect(selectFn).toHaveBeenCalledWith('*', { count: 'exact' });
  });
});

// ─── empresaService.list (alias) ──────────────────────────────────────────────

describe('empresaService.list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delegates to listar and returns the same result', async () => {
    const records = [{ id: 'e2', razao_social: 'Empresa B' }];
    setupListarChain(records, 1);
    const result = await empresaService.list();
    expect(result.data).toEqual(records);
    expect(result.total).toBe(1);
  });
});

describe('empresaService.reativar', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reativa pelo banco, que devolve os acessos arquivados; nunca muda a tabela direto', async () => {
    mockRpc.mockResolvedValue({ data: { ok: true, vinculos_devolvidos: 3, vinculos_no_arquivo: 1 }, error: null });
    await expect(empresaService.reativar('e1')).resolves.toEqual({
      ok: true,
      vinculos_devolvidos: 3,
      vinculos_no_arquivo: 1,
    });
    expect(mockRpc).toHaveBeenCalledWith('qa154_reativar_empresa', { p_empresa_id: 'e1' });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('repassa a recusa do banco', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'apenas administradores podem reativar empresas' } });
    await expect(empresaService.reativar('e1')).rejects.toMatchObject({ message: /administradores/ });
  });
});
