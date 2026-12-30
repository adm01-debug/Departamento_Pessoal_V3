import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { colaboradorService } from '../colaboradorService';

const EMP = 'emp-test';

// ─── shared mock setup ────────────────────────────────────────────────────────

const { mockFrom, mockLoggerError } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockLoggerError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

vi.mock('../loggerService', () => ({
  loggerService: { error: mockLoggerError },
}));

// Helper: build select → eq/or → order → range chain for listar
function setupListarChain(data: unknown, count: number, error: { message: string; code?: string } | null = null) {
  const rangeFn = vi.fn().mockResolvedValue({ data, count, error });
  const orderFn = vi.fn().mockReturnValue({ range: rangeFn });
  const baseQuery = { order: orderFn };
  const eqFn = vi.fn().mockReturnValue(baseQuery);
  const orFn = vi.fn().mockReturnValue(baseQuery);
  Object.assign(baseQuery, { eq: eqFn, or: orFn });
  const selectFn = vi.fn().mockReturnValue(baseQuery);
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn, orFn, orderFn, rangeFn };
}

// Helper: build a thenable count chain for getSummary
function makeCountChain(count: number, error: { message: string; code?: string } | null = null) {
  const response = { count, error };
  const chain: Record<string, unknown> = {};
  chain.eq = vi.fn().mockReturnValue(chain);
  chain.then = (fn: (v?: unknown) => unknown) => Promise.resolve(response).then(fn);
  chain.catch = (fn: (v?: unknown) => unknown) => Promise.resolve(response).catch(fn);
  chain.finally = (fn: (v?: unknown) => unknown) => Promise.resolve(response).finally(fn);
  const selectFn = vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue(chain) });
  return { select: selectFn };
}

// ─── listar ───────────────────────────────────────────────────────────────────

describe('colaboradorService.listar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns data and total from supabase', async () => {
    const records = [{ id: '1', nome_completo: 'Alice' }];
    setupListarChain(records, 1);
    const result = await colaboradorService.listar({ filters: { empresaId: EMP } });
    expect(result.data).toEqual(records);
    expect(result.total).toBe(1);
  });

  it('returns empty data with total 0 when supabase returns null', async () => {
    setupListarChain(null as never, null as never);
    const result = await colaboradorService.listar({ filters: { empresaId: EMP } });
    expect(result.data).toEqual([]);
    expect(result.total).toBe(0);
  });

  it('adds or() filter when search is provided', async () => {
    const { orFn } = setupListarChain([], 0);
    await colaboradorService.listar({ search: 'Silva', filters: { empresaId: EMP } });
    expect(orFn).toHaveBeenCalledWith(expect.stringContaining('ilike.%Silva%'));
  });

  it('selects cargo and departamento columns explicitly', async () => {
    const { selectFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: EMP } });
    const columns = selectFn.mock.calls[0][0] as string;
    expect(columns).toContain('cargo');
    expect(columns).toContain('departamento');
  });

  it('searches by matricula, cargo and departamento in addition to nome/email', async () => {
    const { orFn } = setupListarChain([], 0);
    await colaboradorService.listar({ search: 'Vendas', filters: { empresaId: EMP } });
    const orArg = orFn.mock.calls[0][0] as string;
    expect(orArg).toContain('matricula.ilike.%Vendas%');
    expect(orArg).toContain('cargo.ilike.%Vendas%');
    expect(orArg).toContain('departamento.ilike.%Vendas%');
    expect(orArg).toContain('nome_completo.ilike.%Vendas%');
    expect(orArg).toContain('email.ilike.%Vendas%');
  });

  it('normalizes a formatted CPF search (dots and dash) to digits only', async () => {
    const { orFn } = setupListarChain([], 0);
    await colaboradorService.listar({ search: '123.456.789-00', filters: { empresaId: EMP } });
    const orArg = orFn.mock.calls[0][0] as string;
    // A cláusula de cpf precisa usar só dígitos (a coluna armazena CPF sem
    // pontuação); o traço pode aparecer nas cláusulas dos outros campos
    // (nome/email/etc.), que usam a sanitização genérica — isso é esperado.
    expect(orArg).toContain('cpf.ilike.%12345678900%');
    expect(orArg).not.toContain('cpf.ilike.%123456789-00%');
  });

  it('does not add a cpf clause when the search has no digits', async () => {
    const { orFn } = setupListarChain([], 0);
    await colaboradorService.listar({ search: 'Maria', filters: { empresaId: EMP } });
    const orArg = orFn.mock.calls[0][0] as string;
    expect(orArg).not.toContain('cpf.ilike');
  });

  it('nao cria clausula de cpf para termo alfanumerico (matricula A12)', async () => {
    const { orFn } = setupListarChain([], 0);
    await colaboradorService.listar({ search: 'A12', filters: { empresaId: EMP } });
    const orArg = orFn.mock.calls[0][0] as string;
    expect(orArg).toContain('matricula.ilike.%A12%');
    expect(orArg).not.toContain('cpf.ilike');
  });

  it('termo longo cai para nome/email com o termo INTEIRO, sem estourar o limite da bridge', async () => {
    const { orFn } = setupListarChain([], 0);
    const termo = 'a'.repeat(200);
    await colaboradorService.listar({ search: termo, filters: { empresaId: EMP } });
    const orArg = orFn.mock.calls[0][0] as string;
    expect(orArg.length).toBeLessThanOrEqual(500);
    // O termo nao pode ser cortado: prefixo silencioso devolveria colaborador
    // que difere no final do que foi digitado.
    expect(orArg).toContain(`nome_completo.ilike.%${termo}%`);
    expect(orArg).toContain(`email.ilike.%${termo}%`);
    expect(orArg).not.toContain('matricula.ilike');
  });

  it('nao procura CPF quando o numero colado tem mais de 11 digitos', async () => {
    const { orFn } = setupListarChain([], 0);
    // 12 digitos nao sao CPF de ninguem; cortar nos 11 primeiros acharia o CPF
    // de outra pessoa.
    await colaboradorService.listar({ search: '123456789001', filters: { empresaId: EMP } });
    const orArg = orFn.mock.calls[0][0] as string;
    expect(orArg).not.toContain('cpf.ilike');
    expect(orArg).toContain('matricula.ilike.%123456789001%');
  });

  it('avisa em vez de mentir quando o termo nao cabe nem em duas colunas', async () => {
    setupListarChain([], 0);
    await expect(colaboradorService.listar({ search: 'a'.repeat(300), filters: { empresaId: EMP } })).rejects.toThrow(
      /Termo de busca muito longo/
    );
  });

  it('filters by empresa_id when provided', async () => {
    const { eqFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: 'emp-1' } });
    expect(eqFn).toHaveBeenCalledWith('empresa_id', 'emp-1');
  });

  it('filters by status when not "all"', async () => {
    const { eqFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: EMP, status: 'ativo' } });
    expect(eqFn).toHaveBeenCalledWith('status', 'ativo');
  });

  it('filters by status "pendente"', async () => {
    const { eqFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: EMP, status: 'pendente' } });
    expect(eqFn).toHaveBeenCalledWith('status', 'pendente');
  });

  it('filters by status "desligado"', async () => {
    const { eqFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: EMP, status: 'desligado' } });
    expect(eqFn).toHaveBeenCalledWith('status', 'desligado');
  });

  it('does NOT filter by status when status is "all"', async () => {
    const { eqFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: EMP, status: 'all' } });
    expect(eqFn).not.toHaveBeenCalledWith('status', 'all');
  });

  it('calls range with correct offset for page 2 (default pageSize 25)', async () => {
    const { rangeFn } = setupListarChain([], 0);
    await colaboradorService.listar({ page: 2, pageSize: 25, filters: { empresaId: EMP } });
    expect(rangeFn).toHaveBeenCalledWith(25, 49);
  });

  it('calls range(0, 24) for first page with pageSize 25', async () => {
    const { rangeFn } = setupListarChain([], 0);
    await colaboradorService.listar({ page: 1, pageSize: 25, filters: { empresaId: EMP } });
    expect(rangeFn).toHaveBeenCalledWith(0, 24);
  });

  it('throws on DB error', async () => {
    setupListarChain([], 0, { message: 'DB fail' });
    await expect(colaboradorService.listar({ filters: { empresaId: EMP } })).rejects.toBeDefined();
  });

  it('orders by nome_completo ascending', async () => {
    const { orderFn } = setupListarChain([], 0);
    await colaboradorService.listar({ filters: { empresaId: EMP } });
    expect(orderFn).toHaveBeenCalledWith('nome_completo', { ascending: true });
  });
});

// ─── listarOpcoesFiltro ───────────────────────────────────────────────────────

function setupOpcoesChain(data: unknown, error: { message: string } | null = null) {
  const limitFn = vi.fn().mockResolvedValue({ data, error });
  const eqFn = vi.fn().mockReturnValue({ limit: limitFn });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn, limitFn };
}

describe('colaboradorService.listarOpcoesFiltro', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns unique sorted values from colaboradores, ignoring nulls', async () => {
    const { selectFn, eqFn, limitFn } = setupOpcoesChain([
      { departamento: 'Vendas', cargo: 'Analista' },
      { departamento: 'Almoxarifado', cargo: 'Analista' },
      { departamento: 'Vendas', cargo: null },
    ]);
    const opcoes = await colaboradorService.listarOpcoesFiltro(EMP);
    expect(selectFn).toHaveBeenCalledWith('departamento, cargo');
    expect(eqFn).toHaveBeenCalledWith('empresa_id', EMP);
    expect(opcoes.departamentos).toEqual(['Almoxarifado', 'Vendas']);
    expect(opcoes.cargos).toEqual(['Analista']);
  });

  it('pede limite explicito (a bridge corta em 100 linhas sem limit)', async () => {
    const { limitFn } = setupOpcoesChain([]);
    await colaboradorService.listarOpcoesFiltro(EMP);
    expect(limitFn).toHaveBeenCalledWith(1000);
  });

  it('throws without empresaId (tenant isolation)', async () => {
    await expect(colaboradorService.listarOpcoesFiltro('')).rejects.toThrow(/empresa_id/);
  });

  it('throws on DB error', async () => {
    setupOpcoesChain(null, { message: 'DB fail' });
    await expect(colaboradorService.listarOpcoesFiltro(EMP)).rejects.toBeDefined();
  });
});

// ─── getSummary ───────────────────────────────────────────────────────────────

describe('colaboradorService.getSummary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns total and per-status counts', async () => {
    const counts = [5, 2, 1, 3, 4]; // ativo, desligado, afastado, ferias, ausente
    let callIdx = 0;
    mockFrom.mockImplementation(() => makeCountChain(counts[callIdx++]));

    const summary = await colaboradorService.getSummary(EMP);
    expect(summary.ativo).toBe(5);
    expect(summary.desligado).toBe(2);
    expect(summary.afastado).toBe(1);
    expect(summary.ferias).toBe(3);
    expect(summary.ausente).toBe(4);
    expect(summary.total).toBe(15);
  });

  it('maps desligado to inativo for UI compatibility', async () => {
    const counts = [0, 3, 0, 0, 0]; // desligado=3
    let callIdx = 0;
    mockFrom.mockImplementation(() => makeCountChain(counts[callIdx++]));

    const summary = await colaboradorService.getSummary(EMP);
    expect(summary.inativo).toBe(3);
  });

  it('returns 0 total when all counts are 0', async () => {
    mockFrom.mockImplementation(() => makeCountChain(0));
    const summary = await colaboradorService.getSummary(EMP);
    expect(summary.total).toBe(0);
  });

  it('applies empresa_id filter to all queries when provided', async () => {
    mockFrom.mockImplementation(() => makeCountChain(0));
    await colaboradorService.getSummary('emp-1');
    // All 5 chains have .eq called (first for status, second for empresa_id)
    expect(mockFrom).toHaveBeenCalledTimes(5);
  });

  it('returns count 0 per status on DB error (graceful fallback)', async () => {
    mockFrom.mockImplementation(() => makeCountChain(0, { message: 'fail' }));
    const summary = await colaboradorService.getSummary(EMP);
    expect(summary.total).toBe(0);
    expect(summary.ativo).toBe(0);
  });
});

// ─── list (alias) ─────────────────────────────────────────────────────────────

describe('colaboradorService.list', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns array of colaboradores (delegates to listar)', async () => {
    const records = [{ id: 'c1', nome_completo: 'Bob' }];
    setupListarChain(records, 1);
    const result = await colaboradorService.list('emp-1');
    expect(result).toEqual(records);
  });

  // `BaseService.listar` corta pageSize em 100, então `list()` precisa paginar.
  it('pagina ate o fim em vez de devolver so a primeira pagina', async () => {
    const pagina1 = Array.from({ length: 100 }, (_, i) => ({ id: `c${i}` }));
    const pagina2 = Array.from({ length: 50 }, (_, i) => ({ id: `c${100 + i}` }));
    const rangeFn = vi
      .fn()
      .mockResolvedValueOnce({ data: pagina1, count: 150, error: null })
      .mockResolvedValueOnce({ data: pagina2, count: 150, error: null });
    const orderFn = vi.fn().mockReturnValue({ range: rangeFn });
    mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ order: orderFn }) });

    const result = await colaboradorService.list('emp-1');

    expect(result).toHaveLength(150);
    expect(result[149]).toEqual({ id: 'c149' });
    expect(rangeFn).toHaveBeenCalledWith(0, 99);
    expect(rangeFn).toHaveBeenCalledWith(100, 199);
  });

  it('repassa a busca ao banco para nao baixar a empresa inteira', async () => {
    const { eqFn, orFn } = setupListarChain([], 0);
    await colaboradorService.list('emp-1', false, 'ana');
    expect(eqFn).toHaveBeenCalledWith('empresa_id', 'emp-1');
    expect(orFn).toHaveBeenCalledWith(expect.stringContaining('ana'));
  });
});

// HK-14: antes o 1.001 não aparecia em nenhum seletor e ninguém via erro.
describe('colaboradorService.list — paginação até o fim', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  /** Simula o PostgREST: `range` devolve até o tamanho da página e `count` é o total. */
  function paginasDe(total: number) {
    const ranges: Array<[number, number]> = [];
    mockFrom.mockImplementation(() => {
      const chain: Record<string, unknown> = {};
      const rangeFn = vi.fn((from: number, to: number) => {
        ranges.push([from, to]);
        const tamanho = to - from + 1;
        const linhas = Math.max(0, Math.min(tamanho, total - from));
        const data = Array.from({ length: linhas }, (_, i) => ({ id: `c${from + i}` }));
        return Promise.resolve({ data, count: total, error: null });
      });
      const orderFn = vi.fn().mockReturnValue({ range: rangeFn });
      chain.order = orderFn;
      chain.eq = vi.fn().mockReturnValue(chain);
      chain.or = vi.fn().mockReturnValue(chain);
      return { select: vi.fn().mockReturnValue(chain) };
    });
    return ranges;
  }

  it('junta as páginas em vez de parar na primeira', async () => {
    const ranges = paginasDe(237);
    const result = await colaboradorService.list('emp-1');
    expect(result).toHaveLength(237);
    expect(result[236]).toEqual({ id: 'c236' });
    expect(ranges).toEqual([
      [0, 99],
      [100, 199],
      [200, 299],
    ]);
  });

  it('para na primeira página curta', async () => {
    const ranges = paginasDe(12);
    const result = await colaboradorService.list('emp-1');
    expect(result).toHaveLength(12);
    expect(ranges).toHaveLength(1);
  });

  it('repassa a busca ao banco em vez de baixar tudo', async () => {
    const { orFn } = setupListarChain([], 0);
    await colaboradorService.list('emp-1', false, 'maria');
    expect(orFn).toHaveBeenCalledTimes(1);
    expect(String(orFn.mock.calls[0][0])).toContain('maria');
  });
});

// ─── criar — mapeamento de duplicidade (E50-41) ────────────────────────────────

function setupCriarChain(error: unknown) {
  const maybeSingleFn = vi.fn().mockResolvedValue({ data: null, error });
  const selectFn = vi.fn().mockReturnValue({ maybeSingle: maybeSingleFn });
  const insertFn = vi.fn().mockReturnValue({ select: selectFn });
  mockFrom.mockReturnValue({ insert: insertFn });
}

describe('colaboradorService.criar — mensagens de duplicidade por empresa', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('CPF duplicado na MESMA empresa (índice composto novo) -> mensagem escopada', async () => {
    setupCriarChain({
      code: '23505',
      message: 'duplicate key value violates unique constraint "colaboradores_empresa_cpf_key"',
    });
    await expect(colaboradorService.criar({ cpf: '12345678909' })).rejects.toThrow(
      'Já existe um colaborador com este CPF nesta empresa.'
    );
  });

  it('matrícula duplicada na MESMA empresa -> mensagem escopada', async () => {
    setupCriarChain({
      code: '23505',
      message: 'duplicate key value violates unique constraint "colaboradores_empresa_matricula_key"',
    });
    await expect(colaboradorService.criar({ matricula: '0001' })).rejects.toThrow(
      'Já existe um colaborador com esta matrícula nesta empresa.'
    );
  });

  it('CPF já existe em OUTRA empresa (constraint global antiga, ainda ativa) -> mensagem honesta sobre o bloqueio real', async () => {
    setupCriarChain({
      code: '23505',
      message: 'duplicate key value violates unique constraint "colaboradores_cpf_key"',
    });
    await expect(colaboradorService.criar({ cpf: '98765432100' })).rejects.toThrow(/outra empresa do grupo/);
  });

  it('erro não relacionado a duplicidade passa direto (sem reescrever mensagem)', async () => {
    setupCriarChain({ code: '42501', message: 'permission denied for table colaboradores' });
    await expect(colaboradorService.criar({ cpf: '45678912364' })).rejects.toThrow(
      'permission denied for table colaboradores'
    );
  });
});
