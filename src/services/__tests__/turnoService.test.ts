import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { turnoService } from '../turnoService';

const EMPRESA_ID = 'test-empresa-id';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

// select → order → optional eq → await (thenable)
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

// insert/update → eq → select → maybeSingle
function setupWriteChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const selectFn = vi.fn().mockReturnValue({ maybeSingle });
  const eqFn = vi.fn();
  const __eqChain = { select: selectFn, eq: eqFn };
  eqFn.mockReturnValue(__eqChain);
  return { maybeSingle, selectFn, eqFn };
}

function setupInsertChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const { maybeSingle, selectFn } = setupWriteChain(data, error);
  const insertFn = vi.fn().mockReturnValue({ select: selectFn });
  mockFrom.mockReturnValue({ insert: insertFn });
  return { insertFn, selectFn, maybeSingle };
}

function setupUpdateChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const { maybeSingle, selectFn, eqFn } = setupWriteChain(data, error);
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

// select → eq → eq → order → limit → maybeSingle
function setupSingleChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.order = vi.fn().mockReturnValue(chain);
  chain.limit = vi.fn().mockReturnValue({ maybeSingle });
  const selectFn = vi.fn().mockReturnValue(chain);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, chain, maybeSingle };
}

// ─── listarTurnos ─────────────────────────────────────────────────────────────

describe('turnoService.listarTurnos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns all turnos without empresa filter', async () => {
    const records = [{ id: 't1', nome: 'Manhã' }];
    setupListChain(records);
    const result = await turnoService.listarTurnos(EMPRESA_ID);
    expect(result).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    const result = await turnoService.listarTurnos(EMPRESA_ID);
    expect(result).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await turnoService.listarTurnos('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('orders by nome', async () => {
    const { chain } = setupListChain([]);
    await turnoService.listarTurnos(EMPRESA_ID);
    expect(chain.order).toHaveBeenCalledWith('nome');
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(turnoService.listarTurnos(EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── criarTurno ───────────────────────────────────────────────────────────────

describe('turnoService.criarTurno', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const turnoInsert = { nome: 'Noite', horario_inicio: '22:00', horario_fim: '06:00' };

  it('inserts and returns new turno', async () => {
    const created = { id: 't-new', ...turnoInsert };
    const { insertFn } = setupInsertChain(created);
    const result = await turnoService.criarTurno(turnoInsert);
    expect(insertFn).toHaveBeenCalledWith(turnoInsert);
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(turnoService.criarTurno(turnoInsert)).rejects.toThrow();
  });

  it('throws on DB error', async () => {
    setupInsertChain(null, { message: 'fail' });
    await expect(turnoService.criarTurno(turnoInsert)).rejects.toBeDefined();
  });
});

// ─── atualizarTurno ───────────────────────────────────────────────────────────

describe('turnoService.atualizarTurno', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates and returns the turno', async () => {
    const updated = { id: 't1', nome: 'Tarde' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await turnoService.atualizarTurno('t1', { nome: 'Tarde' }, EMPRESA_ID);
    expect(updateFn).toHaveBeenCalledWith({ nome: 'Tarde' });
    expect(eqFn).toHaveBeenCalledWith('id', 't1');
    expect(result).toEqual(updated);
  });

  it('throws when data is null', async () => {
    setupUpdateChain(null);
    await expect(turnoService.atualizarTurno('t1', {}, EMPRESA_ID)).rejects.toThrow();
  });
});

// ─── excluirTurno ─────────────────────────────────────────────────────────────

describe('turnoService.excluirTurno', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes turno by id', async () => {
    const { deleteFn, eqFn } = setupDeleteChain();
    await turnoService.excluirTurno('t1', EMPRESA_ID);
    expect(deleteFn).toHaveBeenCalled();
    expect(eqFn).toHaveBeenCalledWith('id', 't1');
  });

  it('throws on DB error', async () => {
    setupDeleteChain({ message: 'fail' });
    await expect(turnoService.excluirTurno('t1', EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── listarEscalas ────────────────────────────────────────────────────────────

describe('turnoService.listarEscalas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns all escalas without filters', async () => {
    const records = [{ id: 'e1', data: '2026-07-24' }];
    setupListChain(records);
    const result = await turnoService.listarEscalas(EMPRESA_ID);
    expect(result).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupListChain(null as never);
    const result = await turnoService.listarEscalas(EMPRESA_ID);
    expect(result).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupListChain([]);
    await turnoService.listarEscalas('emp-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('filters by data when provided', async () => {
    const { chain } = setupListChain([]);
    await turnoService.listarEscalas(EMPRESA_ID, '2026-07-24');
    expect(chain.eq).toHaveBeenCalledWith('data', '2026-07-24');
  });

  it('includes colaborador and turno joins in select', async () => {
    const { selectFn } = setupListChain([]);
    await turnoService.listarEscalas(EMPRESA_ID);
    expect(selectFn).toHaveBeenCalledWith(expect.stringContaining('colaborador:colaboradores'));
    expect(selectFn).toHaveBeenCalledWith(expect.stringContaining('turno:turnos'));
  });

  it('throws on DB error', async () => {
    setupListChain([], { message: 'fail' });
    await expect(turnoService.listarEscalas(EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── criarEscala ──────────────────────────────────────────────────────────────

describe('turnoService.criarEscala', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const escalaInsert = { data: '2026-07-24', colaborador_id: 'c1', turno_id: 't1' };

  it('inserts and returns new escala', async () => {
    const created = { id: 'e-new', ...escalaInsert };
    const { insertFn } = setupInsertChain(created);
    const result = await turnoService.criarEscala(escalaInsert);
    expect(insertFn).toHaveBeenCalledWith(escalaInsert);
    expect(result).toEqual(created);
  });

  it('throws when data is null', async () => {
    setupInsertChain(null);
    await expect(turnoService.criarEscala(escalaInsert)).rejects.toThrow();
  });
});

// ─── excluirEscala ────────────────────────────────────────────────────────────

describe('turnoService.excluirEscala', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deletes escala by id', async () => {
    const { deleteFn, eqFn } = setupDeleteChain();
    await turnoService.excluirEscala('e1', EMPRESA_ID);
    expect(deleteFn).toHaveBeenCalled();
    expect(eqFn).toHaveBeenCalledWith('id', 'e1');
  });

  it('throws on DB error', async () => {
    setupDeleteChain({ message: 'fail' });
    await expect(turnoService.excluirEscala('e1', EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── obterEscalaDoDia ─────────────────────────────────────────────────────────

describe('turnoService.obterEscalaDoDia', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the escala for the colaborador on the given date', async () => {
    const escala = {
      id: 'e1',
      turno_id: 't1',
      turno: { nome: 'Comercial', horario_inicio: '08:00', horario_fim: '17:00' },
    };
    setupSingleChain(escala);
    const result = await turnoService.obterEscalaDoDia('col-1', EMPRESA_ID, '2026-09-23');
    expect(result).toEqual(escala);
  });

  it('filters by colaborador_id, empresa_id and the exact date', async () => {
    const { chain } = setupSingleChain(null);
    await turnoService.obterEscalaDoDia('col-1', EMPRESA_ID, '2026-09-23');
    expect(chain.eq).toHaveBeenCalledWith('colaborador_id', 'col-1');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
    expect(chain.eq).toHaveBeenCalledWith('data', '2026-09-23');
  });

  it('returns null when there is no escala for that date', async () => {
    setupSingleChain(null);
    const result = await turnoService.obterEscalaDoDia('col-1', EMPRESA_ID, '2026-09-23');
    expect(result).toBeNull();
  });

  it('throws when empresaId is missing', async () => {
    await expect(turnoService.obterEscalaDoDia('col-1', '', '2026-09-23')).rejects.toThrow('empresa_id obrigatório');
  });

  it('throws on DB error', async () => {
    setupSingleChain(null, { message: 'fail' });
    await expect(turnoService.obterEscalaDoDia('col-1', EMPRESA_ID, '2026-09-23')).rejects.toBeDefined();
  });
});

// ─── atualizarEscala ──────────────────────────────────────────────────────────

describe('turnoService.atualizarEscala', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('updates only turno_id and returns the escala', async () => {
    const updated = { id: 'e1', turno_id: 't2' };
    const { updateFn, eqFn } = setupUpdateChain(updated);
    const result = await turnoService.atualizarEscala('e1', { turno_id: 't2' }, EMPRESA_ID);
    expect(updateFn).toHaveBeenCalledWith({ turno_id: 't2' });
    expect(eqFn).toHaveBeenCalledWith('id', 'e1');
    expect(result).toEqual(updated);
  });

  it('throws when data is null', async () => {
    setupUpdateChain(null);
    await expect(turnoService.atualizarEscala('e1', { turno_id: 't2' }, EMPRESA_ID)).rejects.toThrow();
  });

  it('throws when empresaId is missing', async () => {
    await expect(turnoService.atualizarEscala('e1', { turno_id: 't2' }, '')).rejects.toThrow('empresa_id obrigatório');
  });
});

describe('turnoService.listarEquipe (edge-funct-0139)', () => {
  it('pagina por range em vez de cortar a equipe em 1000', async () => {
    const pagina1 = Array.from({ length: 1000 }, (_, i) => ({
      id: `c${i}`,
      nome_completo: `Colaborador ${i}`,
      departamento: 'Geral',
    }));
    const pagina2 = [
      { id: 'c1000', nome_completo: 'Último', departamento: 'Geral' },
      { id: 'c1001', nome_completo: 'Penúltimo', departamento: 'Geral' },
    ];
    const ranges: Array<[number, number]> = [];
    let chamada = 0;
    const chain: Record<string, unknown> = {};
    chain.eq = vi.fn().mockReturnValue(chain);
    chain.order = vi.fn().mockReturnValue(chain);
    chain.range = vi.fn((de: number, ate: number) => {
      ranges.push([de, ate]);
      const data = chamada === 0 ? pagina1 : pagina2;
      chamada += 1;
      const resp = { data, error: null };
      const thenable: Record<string, unknown> = {
        then: (fn: (v?: unknown) => unknown) => Promise.resolve(resp).then(fn),
        catch: (fn: (v?: unknown) => unknown) => Promise.resolve(resp).catch(fn),
        finally: (fn: (v?: unknown) => unknown) => Promise.resolve(resp).finally(fn),
      };
      return thenable;
    });
    const selectFn = vi.fn().mockReturnValue(chain);
    mockFrom.mockReturnValue({ select: selectFn });

    const equipe = await turnoService.listarEquipe(EMPRESA_ID);

    expect(ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    // Nenhum colaborador da segunda página é perdido.
    expect(equipe).toHaveLength(1002);
  });

  it('para na primeira página incompleta', async () => {
    const ranges: Array<[number, number]> = [];
    const resp = { data: [{ id: 'c1' }], error: null };
    const chain: Record<string, unknown> = {};
    chain.eq = vi.fn().mockReturnValue(chain);
    chain.order = vi.fn().mockReturnValue(chain);
    chain.range = vi.fn((de: number, ate: number) => {
      ranges.push([de, ate]);
      return {
        then: (fn: (v?: unknown) => unknown) => Promise.resolve(resp).then(fn),
      };
    });
    mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue(chain) });

    const equipe = await turnoService.listarEquipe(EMPRESA_ID);
    expect(ranges).toEqual([[0, 999]]);
    expect(equipe).toHaveLength(1);
  });
});
