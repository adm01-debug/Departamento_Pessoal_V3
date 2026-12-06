import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';

const { mockFrom, mockStorage, mockFunctions, mockRpc } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockStorage: { from: vi.fn() },
  mockFunctions: { invoke: vi.fn() },
  mockRpc: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => deepChain(mockFrom(...a)),
    storage: mockStorage,
    functions: mockFunctions,
    rpc: mockRpc,
  },
}));

// Suppress window.location usage in gerarTokenAssinatura
Object.defineProperty(window, 'location', {
  value: { origin: 'https://app.test' },
  writable: true,
});

import {
  contratoTemplateService,
  duracaoDiasContrato,
  motivoProrrogacaoInvalida,
} from '../contratoTemplateService';

const EMPRESA_ID = 'emp-1';

// ─── helpers ─────────────────────────────────────────────────────────────────

function makeListChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const response = { data, error };
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue(chain);
  chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve(response).then(fn);
  chain.catch = (fn: (v?: unknown) => unknown) => Promise.resolve(response).catch(fn);
  chain.finally = (fn: (v?: unknown) => unknown) => Promise.resolve(response).finally(fn);
  const selectFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, chain };
}

function makeSingleChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const single = vi.fn().mockResolvedValue({ data, error });
  const chain: Record<string, unknown> = { maybeSingle, single };
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.select = vi.fn().mockReturnValue(chain);
  const selectFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, chain, maybeSingle, single };
}

// ─── listar ───────────────────────────────────────────────────────────────────

describe('contratoTemplateService.listar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns templates list', async () => {
    const templates = [{ id: 'tpl-1', nome: 'CLT Padrão', tipo_contrato: 'clt_indeterminado' }];
    makeListChain(templates);
    const result = await contratoTemplateService.listar(EMPRESA_ID);
    expect(result).toEqual(templates);
  });

  it('returns empty array when data is null', async () => {
    makeListChain(null as never);
    const result = await contratoTemplateService.listar(EMPRESA_ID);
    expect(result).toEqual([]);
  });

  it('throws on DB error', async () => {
    makeListChain([], { message: 'fail' });
    await expect(contratoTemplateService.listar(EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── obter ────────────────────────────────────────────────────────────────────

describe('contratoTemplateService.obter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns template by id', async () => {
    const tpl = { id: 'tpl-1', nome: 'Estágio' };
    const { maybeSingle } = makeSingleChain(tpl);
    const result = await contratoTemplateService.obter('tpl-1');
    expect(result).toEqual(tpl);
    expect(maybeSingle).toHaveBeenCalled();
  });

  it('returns null when not found', async () => {
    makeSingleChain(null);
    const result = await contratoTemplateService.obter('missing');
    expect(result).toBeNull();
  });

  it('throws on DB error', async () => {
    makeSingleChain(null, { message: 'fail' });
    await expect(contratoTemplateService.obter('tpl-1')).rejects.toBeDefined();
  });
});

// ─── salvar (insert) ──────────────────────────────────────────────────────────

describe('contratoTemplateService.salvar — insert (no id)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts new template and returns it', async () => {
    const newTpl = { id: 'tpl-new', nome: 'PJ', tipo_contrato: 'pj', empresa_id: EMPRESA_ID, corpo_html: '<p/>' };
    const singleFn = vi.fn().mockResolvedValue({ data: newTpl, error: null });
    const selectFn = vi.fn().mockReturnValue({ single: singleFn });
    const insertFn = vi.fn().mockReturnValue({ select: selectFn });
    mockFrom.mockReturnValue({ insert: insertFn });

    const result = await contratoTemplateService.salvar({
      empresa_id: EMPRESA_ID,
      nome: 'PJ',
      tipo_contrato: 'pj',
      corpo_html: '<p/>',
    });
    expect(result).toEqual(newTpl);
    expect(insertFn).toHaveBeenCalled();
  });

  it('throws on insert error', async () => {
    const singleFn = vi.fn().mockResolvedValue({ data: null, error: { message: 'fail' } });
    const selectFn = vi.fn().mockReturnValue({ single: singleFn });
    const insertFn = vi.fn().mockReturnValue({ select: selectFn });
    mockFrom.mockReturnValue({ insert: insertFn });

    await expect(
      contratoTemplateService.salvar({
        empresa_id: EMPRESA_ID,
        nome: 'X',
        tipo_contrato: 'clt_indeterminado',
        corpo_html: '',
      })
    ).rejects.toBeDefined();
  });
});

// ─── salvar (update) ──────────────────────────────────────────────────────────

describe('contratoTemplateService.salvar — update (with id)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates existing template and returns it', async () => {
    const updated = {
      id: 'tpl-1',
      nome: 'Updated',
      tipo_contrato: 'clt_indeterminado',
      empresa_id: EMPRESA_ID,
      corpo_html: '<p/>',
    };
    const singleFn = vi.fn().mockResolvedValue({ data: updated, error: null });
    const selectFn = vi.fn().mockReturnValue({ single: singleFn });
    const eqFn = vi.fn().mockReturnValue({ select: selectFn });
    const updateFn = vi.fn().mockReturnValue({ eq: eqFn });
    mockFrom.mockReturnValue({ update: updateFn });

    const result = await contratoTemplateService.salvar({
      id: 'tpl-1',
      empresa_id: EMPRESA_ID,
      nome: 'Updated',
      tipo_contrato: 'clt_indeterminado',
      corpo_html: '<p/>',
    });
    expect(result).toEqual(updated);
    expect(updateFn).toHaveBeenCalled();
    expect(eqFn).toHaveBeenCalledWith('id', 'tpl-1');
  });
});

// ─── excluir ──────────────────────────────────────────────────────────────────

describe('contratoTemplateService.excluir', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes by id', async () => {
    const eqFn = vi.fn().mockResolvedValue({ error: null });
    const deleteFn = vi.fn().mockReturnValue({ eq: eqFn });
    mockFrom.mockReturnValue({ delete: deleteFn });

    await expect(contratoTemplateService.excluir('tpl-1')).resolves.toBeUndefined();
    expect(eqFn).toHaveBeenCalledWith('id', 'tpl-1');
  });

  it('throws on error', async () => {
    const eqFn = vi.fn().mockResolvedValue({ error: { message: 'fail' } });
    const deleteFn = vi.fn().mockReturnValue({ eq: eqFn });
    mockFrom.mockReturnValue({ delete: deleteFn });

    await expect(contratoTemplateService.excluir('tpl-1')).rejects.toBeDefined();
  });
});

// ─── listarGerados ────────────────────────────────────────────────────────────

describe('contratoTemplateService.listarGerados', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns gerados list', async () => {
    const gerados = [{ id: 'g-1', status: 'gerado' }];
    makeListChain(gerados);
    const result = await contratoTemplateService.listarGerados(EMPRESA_ID);
    expect(result).toEqual(gerados);
  });

  it('returns empty array on null data', async () => {
    makeListChain(null as never);
    const result = await contratoTemplateService.listarGerados(EMPRESA_ID);
    expect(result).toEqual([]);
  });
});

// ─── downloadUrl ─────────────────────────────────────────────────────────────

describe('contratoTemplateService.downloadUrl', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns signed url', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({ data: { signedUrl: 'https://signed.url' }, error: null });
    mockStorage.from.mockReturnValue({ createSignedUrl });

    const result = await contratoTemplateService.downloadUrl('path/to/file.pdf');
    expect(result).toBe('https://signed.url');
  });

  it('throws on storage error', async () => {
    const createSignedUrl = vi.fn().mockResolvedValue({ data: null, error: { message: 'fail' } });
    mockStorage.from.mockReturnValue({ createSignedUrl });

    await expect(contratoTemplateService.downloadUrl('path/x')).rejects.toBeDefined();
  });
});

// ─── listarEventos ────────────────────────────────────────────────────────────

describe('contratoTemplateService.listarEventos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns events for contrato', async () => {
    const events = [
      { id: 'ev-1', evento: 'visualizado', detalhes: null, ip: '1.1.1.1', user_agent: null, created_at: '2026-07-24' },
    ];
    makeListChain(events);
    const result = await contratoTemplateService.listarEventos('c-1');
    expect(result).toEqual(events);
  });

  it('returns empty array on null', async () => {
    makeListChain(null as never);
    const result = await contratoTemplateService.listarEventos('c-1');
    expect(result).toEqual([]);
  });
});

// ─── Prorrogação (CLT art. 445/451) ──────────────────────────────────────────

/** Chain de UPDATE que termina em `.select('id')`, como `prorrogar` usa. */
function makeUpdateChain(data: { id: string }[] | null, error: { message: string } | null = null) {
  const selectFn = vi.fn().mockResolvedValue({ data, error });
  const chain: Record<string, unknown> = { select: selectFn };
  const eqFn = vi.fn().mockReturnValue(chain);
  chain.eq = eqFn;
  const updateFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ update: updateFn });
  return { updateFn, eqFn, selectFn };
}

describe('duracaoDiasContrato', () => {
  it('conta o primeiro e o último dia', () => {
    expect(duracaoDiasContrato('2026-01-01', '2026-02-14')).toBe(45);
    expect(duracaoDiasContrato('2026-01-01', '2026-03-31')).toBe(90);
  });

  it('devolve null em data inválida', () => {
    expect(duracaoDiasContrato('', '2026-03-31')).toBeNull();
  });
});

describe('motivoProrrogacaoInvalida', () => {
  const base = {
    tipoContrato: 'clt_experiencia',
    dataInicio: '2026-01-01',
    dataFimAtual: '2026-02-14',
    novaDataFim: '2026-03-31',
    prorrogado: false,
  };

  it('libera a prorrogação de 45+45 dentro do limite', () => {
    expect(motivoProrrogacaoInvalida(base)).toBeNull();
  });

  it('bloqueia a segunda prorrogação (art. 451)', () => {
    expect(motivoProrrogacaoInvalida({ ...base, prorrogado: true })).toMatch(/art\. 451/);
  });

  it('bloqueia quando a duração total passa de 90 dias na experiência', () => {
    const motivo = motivoProrrogacaoInvalida({ ...base, novaDataFim: '2026-04-30' });
    expect(motivo).toMatch(/120 dias/);
    expect(motivo).toMatch(/90 dias no total/);
  });

  it('bloqueia data igual ou anterior à atual', () => {
    expect(motivoProrrogacaoInvalida({ ...base, novaDataFim: '2026-02-14' })).toMatch(/precisa ser depois/);
    expect(motivoProrrogacaoInvalida({ ...base, novaDataFim: '2026-01-20' })).toMatch(/precisa ser depois/);
  });

  it('bloqueia tipo sem prazo', () => {
    expect(motivoProrrogacaoInvalida({ ...base, tipoContrato: 'clt_indeterminado' })).toMatch(/não tem prazo/);
  });

  it('exige a nova data', () => {
    expect(motivoProrrogacaoInvalida({ ...base, novaDataFim: '' })).toMatch(/Informe a nova data/);
  });

  it('aceita 2 anos em prazo determinado', () => {
    expect(
      motivoProrrogacaoInvalida({
        ...base,
        tipoContrato: 'clt_determinado',
        dataFimAtual: '2026-06-30',
        novaDataFim: '2027-12-31',
      })
    ).toBeNull();
  });
});

describe('contratoTemplateService.prorrogar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('grava data_fim e prorrogado, filtrando empresa e prorrogado=false', async () => {
    const { updateFn, eqFn } = makeUpdateChain([{ id: 'cg-1' }]);
    await contratoTemplateService.prorrogar({
      contratoId: 'cg-1',
      empresaId: EMPRESA_ID,
      novaDataFim: '2026-03-31',
    });
    expect(updateFn).toHaveBeenCalledWith({ data_fim: '2026-03-31', prorrogado: true });
    expect(eqFn).toHaveBeenCalledWith('id', 'cg-1');
    expect(eqFn).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
    expect(eqFn).toHaveBeenCalledWith('prorrogado', false);
  });

  it('falha quando nada foi prorrogado', async () => {
    makeUpdateChain([]);
    await expect(
      contratoTemplateService.prorrogar({ contratoId: 'cg-1', empresaId: EMPRESA_ID, novaDataFim: '2026-03-31' })
    ).rejects.toThrow(/Nada foi prorrogado/);
  });

  it('exige empresa_id', async () => {
    makeUpdateChain([{ id: 'cg-1' }]);
    await expect(
      contratoTemplateService.prorrogar({ contratoId: 'cg-1', empresaId: '', novaDataFim: '2026-03-31' })
    ).rejects.toThrow(/empresa_id/);
  });
});
