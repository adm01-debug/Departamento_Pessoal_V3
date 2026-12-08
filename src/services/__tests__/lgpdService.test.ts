import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { lgpdService } from '../lgpdService';
import type { Insertable } from '@/integrations/supabase/database.types';

const EMPRESA_ID = 'test-empresa-id';

// ─── shared mock setup ────────────────────────────────────────────────────────

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

// Thenable list chain (select → order → optional eq → await)
function setupListChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const response = { data, error };
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  // Leitura paginada (etapa 250): devolve tudo na primeira página.
  chain.range = vi.fn().mockReturnValue(chain);
  chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve(response).then(fn);
  chain.catch = (fn: (v?: unknown) => unknown) => Promise.resolve(response).catch(fn);
  chain.finally = (fn: (v?: unknown) => unknown) => Promise.resolve(response).finally(fn);
  const selectFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, chain };
}

// Insert chain (insert → select → maybeSingle)
function setupInsertChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const selectFn = vi.fn().mockReturnValue({ maybeSingle });
  const insertFn = vi.fn().mockReturnValue({ select: selectFn });
  mockFrom.mockReturnValue({ insert: insertFn });
  return { insertFn, selectFn, maybeSingle };
}

// Update chain (update → eq → select → maybeSingle)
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

// ─── listarConsentimentos ─────────────────────────────────────────────────────

describe('lgpdService.listarConsentimentos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns consentimentos without empresa filter', async () => {
    const records = [{ id: 'lgc-1', aceito: true }];
    setupListChain(records);
    const result = await lgpdService.listarConsentimentos(EMPRESA_ID);
    expect(result).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    const result = await lgpdService.listarConsentimentos(EMPRESA_ID);
    expect(result).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await lgpdService.listarConsentimentos('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('orders by created_at descending', async () => {
    const { chain } = setupListChain([]);
    await lgpdService.listarConsentimentos(EMPRESA_ID);
    expect(chain.order).toHaveBeenCalledWith('created_at', { ascending: false });
  });

  it('selects with colaborador join', async () => {
    const { selectFn } = setupListChain([]);
    await lgpdService.listarConsentimentos(EMPRESA_ID);
    expect(selectFn).toHaveBeenCalledWith(expect.stringContaining('colaborador:colaboradores'));
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(lgpdService.listarConsentimentos(EMPRESA_ID)).rejects.toBeDefined();
  });

  it('also filters by colaborador_id when provided (PARTE I)', async () => {
    const { chain } = setupListChain([]);
    await lgpdService.listarConsentimentos(EMPRESA_ID, 'col-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-1');
  });

  it('does not filter by colaborador_id when omitted', async () => {
    const { chain } = setupListChain([]);
    await lgpdService.listarConsentimentos(EMPRESA_ID);
    expect(chain.eq).not.toHaveBeenCalledWith('colaborador_id', expect.anything());
  });
});

// ─── criarConsentimento ───────────────────────────────────────────────────────

describe('lgpdService.criarConsentimento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns the new consentimento', async () => {
    const created = { id: 'lgc-new', aceito: true };
    const { insertFn } = setupInsertChain(created);
    const payload = { aceito: true, colaborador_id: 'c1', tipo: 'cookies' };
    const result = await lgpdService.criarConsentimento(payload);
    expect(insertFn).toHaveBeenCalledWith(payload);
    expect(result).toEqual(created);
  });

  it('throws when data is null (no record returned)', async () => {
    setupInsertChain(null);
    await expect(lgpdService.criarConsentimento({} as Insertable<'lgpd_consentimentos'>)).rejects.toThrow();
  });

  it('throws on DB error', async () => {
    setupInsertChain(null, { message: 'fail' });
    await expect(lgpdService.criarConsentimento({} as Insertable<'lgpd_consentimentos'>)).rejects.toBeDefined();
  });
});

// ─── revogarConsentimento ─────────────────────────────────────────────────────

describe('lgpdService.revogarConsentimento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates aceito=false and sets revogado_em', async () => {
    const updated = { id: 'lgc-1', aceito: false };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    await lgpdService.revogarConsentimento('lgc-1', EMPRESA_ID);
    const updateArgs = vi.mocked(updateFn).mock.calls[0][0];
    expect(updateArgs.aceito).toBe(false);
    expect(updateArgs.revogado_em).toBeDefined();
    expect(eqFn).toHaveBeenCalledWith('id', 'lgc-1');
  });

  it('throws when data is null', async () => {
    setupUpdateChain(null);
    await expect(lgpdService.revogarConsentimento('lgc-1', EMPRESA_ID)).rejects.toThrow();
  });

  it('throws on DB error', async () => {
    setupUpdateChain(null, { message: 'fail' });
    await expect(lgpdService.revogarConsentimento('lgc-1', EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── listarSolicitacoes ───────────────────────────────────────────────────────

describe('lgpdService.listarSolicitacoes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns solicitacoes without empresa filter', async () => {
    const records = [{ id: 'lgs-1', tipo: 'exclusao' }];
    setupListChain(records);
    const result = await lgpdService.listarSolicitacoes(EMPRESA_ID);
    expect(result).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    const result = await lgpdService.listarSolicitacoes(EMPRESA_ID);
    expect(result).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await lgpdService.listarSolicitacoes('emp-2');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-2');
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(lgpdService.listarSolicitacoes(EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── criarSolicitacao ─────────────────────────────────────────────────────────

describe('lgpdService.criarSolicitacao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns the new solicitacao', async () => {
    const created = { id: 'lgs-new', tipo: 'portabilidade' };
    const { insertFn } = setupInsertChain(created);
    const result = await lgpdService.criarSolicitacao({ tipo: 'portabilidade' });
    expect(insertFn).toHaveBeenCalledWith({ tipo: 'portabilidade' });
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(lgpdService.criarSolicitacao({} as Insertable<'lgpd_solicitacoes'>)).rejects.toThrow();
  });
});

// ─── atualizarSolicitacao ─────────────────────────────────────────────────────

describe('lgpdService.atualizarSolicitacao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates and returns the updated solicitacao', async () => {
    const updated = { id: 'lgs-1', status: 'concluida' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await lgpdService.atualizarSolicitacao('lgs-1', { status: 'concluida' }, EMPRESA_ID);
    expect(updateFn).toHaveBeenCalledWith({ status: 'concluida' });
    expect(eqFn).toHaveBeenCalledWith('id', 'lgs-1');
    expect(result).toEqual(updated);
  });

  it('throws when data is null', async () => {
    setupUpdateChain(null);
    await expect(lgpdService.atualizarSolicitacao('lgs-1', {}, EMPRESA_ID)).rejects.toThrow();
  });

  it('throws on DB error', async () => {
    setupUpdateChain(null, { message: 'fail' });
    await expect(lgpdService.atualizarSolicitacao('lgs-1', {}, EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── regras de retenção de log ────────────────────────────────────────────────

describe('lgpdService.listarRegrasRetencao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('ordena por ligadas primeiro e depois por tabela', async () => {
    const { chain } = setupListChain([{ id: 'r-1', tabela: 'audit_log', dias: 730, ativo: true }]);
    const result = await lgpdService.listarRegrasRetencao();
    expect(chain.order).toHaveBeenCalledWith('ativo', { ascending: false });
    expect(chain.order).toHaveBeenCalledWith('tabela', { ascending: true });
    expect(result).toHaveLength(1);
  });

  it('devolve lista vazia quando data é null', async () => {
    setupListChain(null as never);
    await expect(lgpdService.listarRegrasRetencao()).resolves.toEqual([]);
  });

  it('propaga erro do banco em vez de devolver lista vazia', async () => {
    setupListChain(null as never, { message: 'permission denied' });
    await expect(lgpdService.listarRegrasRetencao()).rejects.toBeDefined();
  });
});

describe('lgpdService.atualizarRegraRetencao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('envia só prazo, situação e observação, sem updated_at', async () => {
    const atualizada = { id: 'r-1', dias: 1095, ativo: true, observacao: 'Exigência fiscal' };
    const { updateFn, eqFn } = setupUpdateChain(atualizada);
    const result = await lgpdService.atualizarRegraRetencao('r-1', {
      dias: 1095,
      ativo: true,
      observacao: 'Exigência fiscal',
    });
    expect(updateFn).toHaveBeenCalledWith({ dias: 1095, ativo: true, observacao: 'Exigência fiscal' });
    expect(eqFn).toHaveBeenCalledWith('id', 'r-1');
    expect(result).toEqual(atualizada);
  });

  it('avisa que exige admin quando a policy devolve nenhuma linha', async () => {
    setupUpdateChain(null);
    await expect(
      lgpdService.atualizarRegraRetencao('r-1', { dias: 30, ativo: true, observacao: null })
    ).rejects.toThrow(/administrador/i);
  });

  it('propaga erro do banco', async () => {
    setupUpdateChain(null, { message: 'fail' });
    await expect(
      lgpdService.atualizarRegraRetencao('r-1', { dias: 30, ativo: false, observacao: null })
    ).rejects.toBeDefined();
  });
});
