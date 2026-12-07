import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { bancoHorasConfigService } from '../bancoHorasConfigService';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

function setupMaybeSingleChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const eqFn = vi.fn().mockReturnValue({ maybeSingle });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn, maybeSingle };
}

function setupInsertChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const selectFn = vi.fn().mockReturnValue({ maybeSingle });
  const insertFn = vi.fn().mockReturnValue({ select: selectFn });
  mockFrom.mockReturnValue({ insert: insertFn });
  return { insertFn, selectFn, maybeSingle };
}

function setupUpdateChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const selectFn = vi.fn().mockReturnValue({ maybeSingle });
  const eqFn = vi.fn();
  const __eqChain = { select: selectFn, eq: eqFn };
  eqFn.mockReturnValue(__eqChain);
  const updateFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ update: updateFn });
  return { updateFn, eqFn, selectFn, maybeSingle };
}

// ─── buscar ───────────────────────────────────────────────────────────────────

describe('bancoHorasConfigService.buscar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns config for empresa', async () => {
    const config = { id: 'bhc-1', empresa_id: 'emp-1', saldo_maximo_horas: 40 };
    setupMaybeSingleChain(config);
    const result = await bancoHorasConfigService.buscar('emp-1');
    expect(result).toEqual(config);
    expect(mockFrom).toHaveBeenCalledWith('banco_horas_config');
  });

  it('returns null when no config exists', async () => {
    setupMaybeSingleChain(null);
    const result = await bancoHorasConfigService.buscar('emp-1');
    expect(result).toBeNull();
  });

  it('filters by empresa_id', async () => {
    const { eqFn } = setupMaybeSingleChain(null);
    await bancoHorasConfigService.buscar('emp-42');
    expect(eqFn).toHaveBeenCalledWith('empresa_id', 'emp-42');
  });

  it('throws on DB error', async () => {
    setupMaybeSingleChain(null, { message: 'fail' });
    await expect(bancoHorasConfigService.buscar('emp-1')).rejects.toBeDefined();
  });
});

// ─── salvar (upsert) ──────────────────────────────────────────────────────────
//
// Item ponto-jorn-0271: o salvar era read-then-write e, sem UNIQUE(empresa_id),
// duas abas criavam configuracoes duplicadas (e o maybeSingle do buscar passava
// a estourar). Agora e um upsert unico com onConflict empresa_id.

describe('bancoHorasConfigService.salvar (upsert)', () => {
  const setupUpsertChain = (data: unknown, error: unknown = null, opts: { omitData?: boolean } = {}) => {
    const maybeSingle = vi.fn().mockResolvedValue({ data, error });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const upsert = vi.fn().mockReturnValue({ select });
    mockFrom.mockReturnValue({ upsert });
    return { upsert, select, maybeSingle, ...opts };
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('faz upsert com onConflict empresa_id e devolve o registro', async () => {
    const saved = { id: 'bhc-1', empresa_id: 'emp-1', saldo_maximo_horas: 60 };
    const { upsert } = setupUpsertChain(saved);

    const result = await bancoHorasConfigService.salvar({ empresa_id: 'emp-1', saldo_maximo_horas: 60 });

    expect(mockFrom).toHaveBeenCalledWith('banco_horas_config');
    expect(upsert).toHaveBeenCalledWith({ empresa_id: 'emp-1', saldo_maximo_horas: 60 }, { onConflict: 'empresa_id' });
    expect(result).toEqual(saved);
  });

  it('nao faz leitura previa: chama from uma unica vez', async () => {
    setupUpsertChain({ id: 'bhc-1', empresa_id: 'emp-1' });
    await bancoHorasConfigService.salvar({ empresa_id: 'emp-1' });
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });

  it('lanca erro quando o banco recusa o upsert', async () => {
    setupUpsertChain(null, { message: 'duplicate key value violates unique constraint' });
    await expect(bancoHorasConfigService.salvar({ empresa_id: 'emp-1' })).rejects.toBeDefined();
  });

  it('lanca erro quando o upsert nao devolve registro', async () => {
    setupUpsertChain(null);
    await expect(bancoHorasConfigService.salvar({ empresa_id: 'emp-1' })).rejects.toThrow();
  });

  it('exige empresa_id antes de ir ao banco', async () => {
    const { upsert } = setupUpsertChain({ id: 'bhc-1' });
    let mensagem = '';
    try {
      await bancoHorasConfigService.salvar({ empresa_id: '' as unknown as string });
    } catch (e) {
      mensagem = (e as Error).message;
    }
    expect(mensagem).toContain('empresa_id é obrigatório');
    expect(upsert).not.toHaveBeenCalled();
  });
});
