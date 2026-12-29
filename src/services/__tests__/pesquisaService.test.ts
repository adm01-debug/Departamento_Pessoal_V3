import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { makeChain } from '@/test/chain';
import { pesquisaService } from '../pesquisaService';
import type { Insertable } from '@/integrations/supabase/database.types';

const EMPRESA_ID = 'test-empresa-id';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

function setupListChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const response = { data, error };
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve(response).then(fn);
  chain.catch = (fn: (v?: unknown) => unknown) => Promise.resolve(response).catch(fn);
  chain.finally = (fn: (v?: unknown) => unknown) => Promise.resolve(response).finally(fn);
  const selectFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, chain };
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

function setupDeleteChain(error: { message: string; code?: string } | null = null) {
  const eqFn = vi.fn();
  const __delChain = {
    then: (r: (v?: unknown) => unknown) => Promise.resolve({ error }).then(r),
    catch: (r: (v?: unknown) => unknown) => Promise.resolve({ error }).catch(r),
    finally: (r: (v?: unknown) => unknown) => Promise.resolve({ error }).finally(r),
    eq: eqFn,
  };
  eqFn.mockReturnValue(__delChain);
  const deleteFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ delete: deleteFn });
  return { deleteFn, eqFn };
}

// Eq chain for listarPerguntas/listarRespostas (select → eq → order → await)
function setupEqOrderChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const orderFn = vi.fn().mockResolvedValue({ data, error });
  const eqFn = vi.fn().mockReturnValue({ order: orderFn });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn, orderFn };
}

// Simple eq chain (select → eq → await)
function setupEqChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const eqFn = vi.fn().mockResolvedValue({ data, error });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn };
}

// ─── listar ───────────────────────────────────────────────────────────────────

describe('pesquisaService.listar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns pesquisas without empresa filter', async () => {
    const records = [{ id: 'p1', titulo: 'Clima Org' }];
    setupListChain(records);
    expect(await pesquisaService.listar(EMPRESA_ID)).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    expect(await pesquisaService.listar(EMPRESA_ID)).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await pesquisaService.listar('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(pesquisaService.listar(EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── criar ────────────────────────────────────────────────────────────────────

describe('pesquisaService.criar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new pesquisa', async () => {
    const created = { id: 'p-new', titulo: 'NPS' };
    const { insertFn } = setupInsertChain(created);
    const result = await pesquisaService.criar({ titulo: 'NPS' });
    expect(insertFn).toHaveBeenCalledWith({ titulo: 'NPS' });
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(pesquisaService.criar({} as Insertable<'pesquisas'>)).rejects.toThrow();
  });
});

// ─── atualizar ────────────────────────────────────────────────────────────────

describe('pesquisaService.atualizar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates and returns pesquisa', async () => {
    const updated = { id: 'p1', status: 'publicada' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await pesquisaService.atualizar('p1', { status: 'publicada' }, EMPRESA_ID);
    expect(updateFn).toHaveBeenCalledWith({ status: 'publicada' });
    expect(eqFn).toHaveBeenCalledWith('id', 'p1');
    expect(result).toEqual(updated);
  });

  it('throws when data is null', async () => {
    setupUpdateChain(null);
    await expect(pesquisaService.atualizar('p1', {}, EMPRESA_ID)).rejects.toThrow();
  });
});

// ─── excluir ──────────────────────────────────────────────────────────────────

describe('pesquisaService.excluir', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes pesquisa by id', async () => {
    const { deleteFn, eqFn } = setupDeleteChain();
    await pesquisaService.excluir('p1', EMPRESA_ID);
    expect(deleteFn).toHaveBeenCalled();
    expect(eqFn).toHaveBeenCalledWith('id', 'p1');
  });
});

// ─── listarPerguntas ──────────────────────────────────────────────────────────

describe('pesquisaService.listarPerguntas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns perguntas for given pesquisaId', async () => {
    const records = [{ id: 'q1', texto: 'Como você avalia?' }];
    const { eqFn } = setupEqOrderChain(records);
    const result = await pesquisaService.listarPerguntas('p1');
    expect(result).toEqual(records);
    expect(eqFn).toHaveBeenCalledWith('pesquisa_id', 'p1');
  });

  it('returns empty array when data is null', async () => {
    setupEqOrderChain(null as never);
    expect(await pesquisaService.listarPerguntas('p1')).toEqual([]);
  });

  it('throws on DB error', async () => {
    setupEqOrderChain([], { message: 'fail' });
    await expect(pesquisaService.listarPerguntas('p1')).rejects.toBeDefined();
  });
});

// ─── criarPergunta ────────────────────────────────────────────────────────────

describe('pesquisaService.criarPergunta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new pergunta', async () => {
    const created = { id: 'q-new', texto: 'Nova pergunta' };
    const { insertFn } = setupInsertChain(created);
    const payload = { texto: 'Nova pergunta', pesquisa_id: 'p1' };
    const result = await pesquisaService.criarPergunta(payload);
    expect(insertFn).toHaveBeenCalledWith(payload);
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(pesquisaService.criarPergunta({} as Insertable<'pesquisas_perguntas'>)).rejects.toThrow();
  });
});

// ─── excluirPergunta ──────────────────────────────────────────────────────────

describe('pesquisaService.excluirPergunta', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes pergunta by id after cross-tenant ownership check', async () => {
    // 1) pergunta → pesquisa_id | 2) pesquisa → empresa_id | 3) delete
    const pergChain = makeChain({ data: { pesquisa_id: 'p1' }, error: null });
    const pesqChain = makeChain({ data: { empresa_id: EMPRESA_ID }, error: null });
    const delChain = makeChain({ error: null });
    mockFrom.mockReturnValueOnce(pergChain).mockReturnValueOnce(pesqChain).mockReturnValueOnce(delChain);

    await pesquisaService.excluirPergunta('q1', EMPRESA_ID);
    expect(delChain.eq).toHaveBeenCalledWith('id', 'q1');
    expect(delChain.eq).toHaveBeenCalledWith('pesquisa_id', 'p1');
  });

  it('fail-closed: rejeita pergunta de outro tenant', async () => {
    const pergChain = makeChain({ data: { pesquisa_id: 'p1' }, error: null });
    const pesqChain = makeChain({ data: { empresa_id: 'outra-empresa' }, error: null });
    mockFrom.mockReturnValueOnce(pergChain).mockReturnValueOnce(pesqChain);

    await expect(pesquisaService.excluirPergunta('q1', EMPRESA_ID)).rejects.toThrow(/outro tenant/);
  });
});

// ─── enviarResposta ───────────────────────────────────────────────────────────

describe('pesquisaService.enviarResposta e enviarRespostas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // Só `insert`, sem `select`: ler de volta uma resposta sem nome é do RH, e o envio seria recusado.
  it('gravam sem ler de volta', async () => {
    const insert = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockReturnValue({ insert });
    const resposta = { pesquisa_id: 'p1', pergunta_id: 'q1', valor_numerico: 8 };
    await expect(pesquisaService.enviarResposta(resposta)).resolves.toBeUndefined();
    await expect(pesquisaService.enviarRespostas([resposta])).resolves.toBeUndefined();
    expect(insert.mock.calls).toEqual([[resposta], [[resposta]]]);
  });

  it('recusa do banco chega a quem enviou, e lista vazia não vai ao banco', async () => {
    mockFrom.mockReturnValue({ insert: vi.fn().mockResolvedValue({ error: { message: 'rls' } }) });
    await expect(pesquisaService.enviarResposta({} as Insertable<'pesquisas_respostas'>)).rejects.toBeDefined();
    await expect(pesquisaService.enviarRespostas([])).rejects.toThrow('Nenhuma resposta para enviar.');
  });
});

// ─── listarRespostas ──────────────────────────────────────────────────────────

describe('pesquisaService.listarRespostas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns respostas for given pesquisaId', async () => {
    const records = [{ id: 'r1', nota: 9 }];
    const { eqFn } = setupEqChain(records);
    const result = await pesquisaService.listarRespostas('p1');
    expect(result).toEqual(records);
    expect(eqFn).toHaveBeenCalledWith('pesquisa_id', 'p1');
  });

  it('returns empty array when data is null', async () => {
    setupEqChain(null as never);
    expect(await pesquisaService.listarRespostas('p1')).toEqual([]);
  });
});
