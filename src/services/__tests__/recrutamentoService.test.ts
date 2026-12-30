import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { recrutamentoService } from '../recrutamentoService';

const EMPRESA_ID = '00000000-0000-4000-8000-000000000001';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)), rpc: (...a: unknown[]) => mockRpc(...a) },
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

// ─── Vagas ────────────────────────────────────────────────────────────────────

describe('recrutamentoService.listarVagas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns vagas without empresa filter', async () => {
    const records = [{ id: '00000000-0000-4000-8000-000000000008', titulo: 'Dev Senior' }];
    setupListChain(records);
    expect(await recrutamentoService.listarVagas(EMPRESA_ID)).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    expect(await recrutamentoService.listarVagas(EMPRESA_ID)).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await recrutamentoService.listarVagas('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(recrutamentoService.listarVagas(EMPRESA_ID)).rejects.toBeDefined();
  });
});

describe('recrutamentoService.criarVaga', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new vaga', async () => {
    const created = { id: 'v-new', titulo: 'Analista' };
    const { insertFn } = setupInsertChain(created);
    const result = await recrutamentoService.criarVaga({ titulo: 'Analista' });
    expect(insertFn).toHaveBeenCalledWith({ titulo: 'Analista' });
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(recrutamentoService.criarVaga({})).rejects.toThrow();
  });
});

describe('recrutamentoService.atualizarVaga', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates and returns vaga', async () => {
    const updated = { id: '00000000-0000-4000-8000-000000000008', status: 'fechada' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await recrutamentoService.atualizarVaga(
      '00000000-0000-4000-8000-000000000008',
      { status: 'fechada' },
      EMPRESA_ID
    );
    expect(updateFn).toHaveBeenCalledWith({ status: 'fechada' });
    expect(eqFn).toHaveBeenCalledWith('id', '00000000-0000-4000-8000-000000000008');
    expect(result).toEqual(updated);
  });

  it('throws when data is null', async () => {
    setupUpdateChain(null);
    await expect(
      recrutamentoService.atualizarVaga('00000000-0000-4000-8000-000000000008', {}, EMPRESA_ID)
    ).rejects.toThrow();
  });
});

describe('recrutamentoService.excluirVaga', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes vaga by id', async () => {
    const { eqFn } = setupDeleteChain();
    await recrutamentoService.excluirVaga('00000000-0000-4000-8000-000000000008', EMPRESA_ID);
    expect(eqFn).toHaveBeenCalledWith('id', '00000000-0000-4000-8000-000000000008');
  });
});

// ─── Candidatos ───────────────────────────────────────────────────────────────

describe('recrutamentoService.listarCandidatos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns candidatos without empresa filter', async () => {
    const records = [{ id: '00000000-0000-4000-8000-000000000009', nome: 'João' }];
    setupListChain(records);
    expect(await recrutamentoService.listarCandidatos(EMPRESA_ID)).toEqual(records);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await recrutamentoService.listarCandidatos('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    expect(await recrutamentoService.listarCandidatos(EMPRESA_ID)).toEqual([]);
  });
});

describe('recrutamentoService.criarCandidato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new candidato', async () => {
    const created = { id: 'ca-new', nome: 'Maria' };
    const { insertFn } = setupInsertChain(created);
    const result = await recrutamentoService.criarCandidato({ nome: 'Maria' });
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(recrutamentoService.criarCandidato({})).rejects.toThrow();
  });
});

describe('recrutamentoService.atualizarCandidato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates and returns candidato', async () => {
    const updated = { id: '00000000-0000-4000-8000-000000000009', observacoes: 'aprovado' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await recrutamentoService.atualizarCandidato(
      '00000000-0000-4000-8000-000000000009',
      { observacoes: 'aprovado' },
      EMPRESA_ID
    );
    expect(updateFn).toHaveBeenCalledWith({ observacoes: 'aprovado' });
    expect(eqFn).toHaveBeenCalledWith('id', '00000000-0000-4000-8000-000000000009');
    expect(result).toEqual(updated);
  });
});

describe('recrutamentoService.excluirCandidato', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes candidato by id', async () => {
    const { eqFn } = setupDeleteChain();
    await recrutamentoService.excluirCandidato('00000000-0000-4000-8000-000000000009', EMPRESA_ID);
    expect(eqFn).toHaveBeenCalledWith('id', '00000000-0000-4000-8000-000000000009');
  });
});

// ─── Candidaturas ─────────────────────────────────────────────────────────────

describe('recrutamentoService.listarCandidaturas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns candidaturas without vaga filter', async () => {
    const records = [{ id: 'cu1', candidato: { id: 'c1', nome: 'Ana' } }];
    setupListChain(records);
    expect(await recrutamentoService.listarCandidaturas(EMPRESA_ID)).toEqual(records);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('gestor recebe nome e resumo do RH, sem currículo, CPF, telefone nem e-mail', async () => {
    setupListChain([
      { id: 'cu1', candidato_id: 'c1', candidato: null },
      { id: 'cu2', candidato_id: 'c2', candidato: null },
    ]);
    mockRpc.mockResolvedValue({
      data: [{ candidato_id: 'c1', nome: 'Ana', resumo: 'Dez anos em compras' }],
      error: null,
    });
    const [ana, outro] = await recrutamentoService.listarCandidaturas(EMPRESA_ID);
    expect(mockRpc).toHaveBeenCalledWith('candidatos_das_minhas_vagas', { _empresa_id: EMPRESA_ID });
    expect(ana.candidato).toMatchObject({
      nome: 'Ana',
      resumo_para_gestor: 'Dez anos em compras',
      curriculo_url: null,
      cpf: null,
      telefone: null,
      email: null,
    });
    expect(outro.candidato).toBeNull();
  });

  it('falha ao ler os nomes aparece como erro', async () => {
    setupListChain([{ id: 'cu1', candidato_id: 'c1', candidato: null }]);
    mockRpc.mockResolvedValue({ data: null, error: { message: 'recusado' } });
    await expect(recrutamentoService.listarCandidaturas(EMPRESA_ID)).rejects.toMatchObject({ message: 'recusado' });
  });

  it('filters by vaga_id when provided', async () => {
    const { chain } = setupListChain([]);
    await recrutamentoService.listarCandidaturas(EMPRESA_ID, '00000000-0000-4000-8000-000000000008');
    expect(chain.eq).toHaveBeenCalledWith('vaga_id', '00000000-0000-4000-8000-000000000008');
  });

  it('includes candidato and vaga joins', async () => {
    const { selectFn } = setupListChain([]);
    await recrutamentoService.listarCandidaturas(EMPRESA_ID);
    expect(selectFn).toHaveBeenCalledWith(expect.stringContaining('candidato:candidatos'));
    expect(selectFn).toHaveBeenCalledWith(expect.stringContaining('vaga:vagas'));
  });
});

describe('recrutamentoService.criarCandidatura', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new candidatura', async () => {
    const created = {
      id: 'cu-new',
      vaga_id: '00000000-0000-4000-8000-000000000008',
      candidato_id: '00000000-0000-4000-8000-000000000009',
    };
    const { insertFn } = setupInsertChain(created);
    const result = await recrutamentoService.criarCandidatura({
      vaga_id: '00000000-0000-4000-8000-000000000008',
      candidato_id: '00000000-0000-4000-8000-000000000009',
    });
    expect(result).toEqual(created);
  });

  it('traduz unique violation (23505) para mensagem amigável', async () => {
    setupInsertChain(null, {
      code: '23505',
      message: 'duplicate key value violates unique constraint "candidaturas_vaga_id_candidato_id_key"',
    });
    await expect(
      recrutamentoService.criarCandidatura({
        vaga_id: '00000000-0000-4000-8000-000000000008',
        candidato_id: '00000000-0000-4000-8000-000000000009',
      })
    ).rejects.toThrow('Candidato já inscrito nesta vaga.');
  });
});

describe('recrutamentoService.atualizarCandidatura', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates and returns candidatura', async () => {
    const updated = { id: 'cu1', etapa: 'entrevista' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await recrutamentoService.atualizarCandidatura('cu1', { etapa: 'entrevista' }, EMPRESA_ID);
    expect(updateFn).toHaveBeenCalledWith({ etapa: 'entrevista' });
    expect(eqFn).toHaveBeenCalledWith('id', 'cu1');
    expect(result).toEqual(updated);
  });
});

describe('recrutamentoService.excluirCandidatura', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes candidatura by id', async () => {
    const { eqFn } = setupDeleteChain();
    await recrutamentoService.excluirCandidatura('cu1', EMPRESA_ID);
    expect(eqFn).toHaveBeenCalledWith('id', 'cu1');
  });
});

// ─── Entrevistas / Testes / Anotações ────────────────────────────────────────

describe('recrutamentoService.agendarEntrevista', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new entrevista', async () => {
    const created = { id: 'e-new', data_hora: '2026-07-30T10:00:00Z' };
    const { insertFn } = setupInsertChain(created);
    const result = await recrutamentoService.agendarEntrevista({ data_hora: '2026-07-30T10:00:00Z' });
    expect(result).toEqual(created);
  });
});

describe('recrutamentoService.registrarTeste', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new teste', async () => {
    const created = { id: 't-new', nome_teste: 'tecnico' };
    const { insertFn } = setupInsertChain(created);
    const result = await recrutamentoService.registrarTeste({ nome_teste: 'tecnico' });
    expect(result).toEqual(created);
  });
});

describe('recrutamentoService.adicionarAnotacao', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('inserts and returns new anotacao', async () => {
    const created = { id: 'a-new', anotacao: 'Bom candidato' };
    const { insertFn } = setupInsertChain(created);
    const result = await recrutamentoService.adicionarAnotacao({ anotacao: 'Bom candidato' });
    expect(result).toEqual(created);
  });
});
