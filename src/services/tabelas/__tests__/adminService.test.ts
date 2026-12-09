import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

function makeChain(data: unknown = [], error: { message: string; code?: string } | null = null) {
  const result = { data, error };
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const limit = vi
    .fn()
    .mockReturnValue({ maybeSingle, then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn) });
  const order = vi.fn().mockReturnValue({
    limit,
    eq: vi.fn().mockResolvedValue(result),
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  });
  const eq = vi
    .fn()
    .mockReturnValue({ order, maybeSingle, then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn) });
  const deleteEqResult: Record<string, unknown> = {
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  };
  const deleteEq = vi.fn().mockReturnValue(deleteEqResult);
  deleteEqResult.eq = deleteEq;
  const delete_ = vi.fn().mockReturnValue({ eq: deleteEq });
  // `update` encadeia dois `.eq` (id e user_id) e so entao resolve — e o
  // formato que savedFiltersService.atualizar/definirPadrao usam.
  const updateEqResult: Record<string, unknown> = {
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  };
  const updateEq = vi.fn().mockReturnValue(updateEqResult);
  updateEqResult.eq = updateEq;
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const upsert = vi.fn().mockResolvedValue(result);
  const insert = vi.fn().mockResolvedValue(result);
  const select = vi.fn().mockReturnValue({
    order,
    eq,
    maybeSingle,
    limit,
    then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
  });
  return { select, eq, order, upsert, insert, update, updateEq, delete: delete_, maybeSingle, limit };
}

import {
  logEnvioRelatoriosService,
  relatoriosAgendadosService,
  savedFiltersService,
  bitrix24Service,
} from '../adminService';

describe('logEnvioRelatoriosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listar queries log_envio_relatorios', async () => {
    const chain = makeChain([{ id: 'l1' }]);
    mockFrom.mockReturnValue(chain);
    const result = await logEnvioRelatoriosService.listar();
    expect(mockFrom).toHaveBeenCalledWith('log_envio_relatorios');
    expect(Array.isArray(result)).toBe(true);
  });

  // `log_envio_relatorios` não tem `empresa_id` (só `agendamento_id`, FK
  // para `relatorios_agendados`, que sim tem `empresa_id`) — com empresaId,
  // o serviço busca em duas etapas: agendamentos da empresa, depois os logs
  // desses agendamentos.
  it('listar with empresaId filters via relatorios_agendados first', async () => {
    const agendamentosEq = vi.fn().mockResolvedValue({ data: [{ id: 'ag-1' }], error: null });
    const agendamentosChain = { select: vi.fn().mockReturnValue({ eq: agendamentosEq }) };

    const logsResult = { data: [{ id: 'log-1', agendamento_id: 'ag-1' }], error: null };
    const inFn = vi.fn().mockResolvedValue(logsResult);
    const limitFn = vi.fn().mockReturnValue({ in: inFn });
    const orderFn = vi.fn().mockReturnValue({ limit: limitFn });
    const logsChain = { select: vi.fn().mockReturnValue({ order: orderFn }) };

    mockFrom.mockReturnValueOnce(agendamentosChain).mockReturnValueOnce(logsChain);

    const result = await logEnvioRelatoriosService.listar('emp-1');

    expect(mockFrom).toHaveBeenNthCalledWith(1, 'relatorios_agendados');
    expect(agendamentosEq).toHaveBeenCalledWith('empresa_id', 'emp-1');
    expect(mockFrom).toHaveBeenNthCalledWith(2, 'log_envio_relatorios');
    expect(inFn).toHaveBeenCalledWith('agendamento_id', ['ag-1']);
    expect(result).toEqual([{ id: 'log-1', agendamento_id: 'ag-1' }]);
  });

  it('listar with empresaId returns [] when the empresa has no agendamentos', async () => {
    const agendamentosEq = vi.fn().mockResolvedValue({ data: [], error: null });
    mockFrom.mockReturnValueOnce({ select: vi.fn().mockReturnValue({ eq: agendamentosEq }) });
    const result = await logEnvioRelatoriosService.listar('emp-1');
    expect(result).toEqual([]);
    expect(mockFrom).toHaveBeenCalledTimes(1);
  });
});

describe('relatoriosAgendadosService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listar queries relatorios_agendados', async () => {
    const chain = makeChain([{ id: 'r1' }]);
    mockFrom.mockReturnValue(chain);
    const result = await relatoriosAgendadosService.listar();
    expect(mockFrom).toHaveBeenCalledWith('relatorios_agendados');
    expect(Array.isArray(result)).toBe(true);
  });

  it('listar returns [] when data is null', async () => {
    const chain = makeChain(null);
    mockFrom.mockReturnValue(chain);
    const result = await relatoriosAgendadosService.listar();
    expect(result).toEqual([]);
  });

  it('criar calls insert on relatorios_agendados', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await relatoriosAgendadosService.criar({
      nome: 'Relatório A',
      email_destinatario: 'rh@empresa.com',
      frequencia: 'mensal',
      tipo_relatorio: 'folha',
    });
    expect(mockFrom).toHaveBeenCalledWith('relatorios_agendados');
    expect(chain.insert).toHaveBeenCalled();
  });

  it('excluir calls delete.eq on relatorios_agendados', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await relatoriosAgendadosService.excluir('id-1', 'emp-1');
    expect(mockFrom).toHaveBeenCalledWith('relatorios_agendados');
    expect(chain.delete).toHaveBeenCalled();
  });
});

describe('savedFiltersService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('listar queries saved_filters by user_id', async () => {
    const chain = makeChain([{ id: 'f1' }]);
    mockFrom.mockReturnValue(chain);
    const result = await savedFiltersService.listar('user-1');
    expect(mockFrom).toHaveBeenCalledWith('saved_filters');
    expect(Array.isArray(result)).toBe(true);
  });

  it('criar calls insert on saved_filters', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await savedFiltersService.criar({ user_id: 'u1', name: 'Filtro', entity_type: 'colaboradores' });
    expect(chain.insert).toHaveBeenCalled();
  });

  it('excluir calls delete on saved_filters', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await savedFiltersService.excluir('filter-1', 'user-1');
    expect(chain.delete).toHaveBeenCalled();
  });

  // Etapa 237: as duas operacoes que faltavam para o fluxo deixar de ser
  // "cria sem editar" — atualizar o filtro e eleger o padrao.
  it('atualizar manda update filtrando por id E por user_id', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await savedFiltersService.atualizar('filter-1', 'user-1', { name: 'Novo nome' });
    expect(mockFrom).toHaveBeenCalledWith('saved_filters');
    expect(chain.update).toHaveBeenCalledWith(expect.objectContaining({ name: 'Novo nome' }));
    expect(chain.updateEq).toHaveBeenCalledWith('id', 'filter-1');
    expect(chain.updateEq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('definirPadrao manda UM update com is_default true (a regra de exclusividade e do banco)', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await savedFiltersService.definirPadrao('filter-2', 'user-1');
    expect(chain.update).toHaveBeenCalledTimes(1);
    expect(chain.update).toHaveBeenCalledWith({ is_default: true });
    expect(chain.updateEq).toHaveBeenCalledWith('id', 'filter-2');
    expect(chain.updateEq).toHaveBeenCalledWith('user_id', 'user-1');
  });

  it('atualizar e definirPadrao recusam user_id vazio (isolamento de tenant)', async () => {
    mockFrom.mockReturnValue(makeChain());
    await expect(savedFiltersService.atualizar('filter-1', '', { name: 'x' })).rejects.toThrow('user_id obrigatório');
    await expect(savedFiltersService.definirPadrao('filter-1', '')).rejects.toThrow('user_id obrigatório');
  });

  it('atualizar propaga o erro do PostgREST (23505 de nome repetido)', async () => {
    const chain = makeChain(null, { message: 'duplicate key value violates unique constraint', code: '23505' });
    mockFrom.mockReturnValue(chain);
    await expect(savedFiltersService.atualizar('filter-1', 'user-1', { name: 'repetido' })).rejects.toMatchObject({
      code: '23505',
    });
  });
});

describe('bitrix24Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getConfig queries bitrix24_config with limit/maybeSingle', async () => {
    const chain = makeChain({ id: 'b1', token: 'tok' });
    mockFrom.mockReturnValue(chain);
    await bitrix24Service.getConfig();
    expect(mockFrom).toHaveBeenCalledWith('bitrix24_config');
  });

  it('saveConfig calls upsert on bitrix24_config', async () => {
    const chain = makeChain();
    mockFrom.mockReturnValue(chain);
    await bitrix24Service.saveConfig({ webhook_url: 'https://bitrix.example.com/hook' });
    expect(mockFrom).toHaveBeenCalledWith('bitrix24_config');
    expect(chain.upsert).toHaveBeenCalled();
  });

  it('getLogs queries bitrix24_sync_logs', async () => {
    const chain = makeChain([{ id: 'log1' }]);
    mockFrom.mockReturnValue(chain);
    const result = await bitrix24Service.getLogs();
    expect(mockFrom).toHaveBeenCalledWith('bitrix24_sync_logs');
    expect(Array.isArray(result)).toBe(true);
  });
});
