import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Mock } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { premiacoesService, PERIODO_SEM_DATA } from '../premiacoesService';
import { makeChain } from '@/test/chain';
import type { CenarioROIInput } from '../premiacoesService';

const EMPRESA_ID = '00000000-0000-4000-8000-000000000001';

type SelectChain = { eq: ReturnType<typeof vi.fn>; order: ReturnType<typeof vi.fn>; filter: ReturnType<typeof vi.fn> };
type InsertChain = {
  select: ReturnType<typeof vi.fn>;
  then: (fn: unknown) => unknown;
  catch: (fn: unknown) => unknown;
};

const { mockFrom } = vi.hoisted<{ mockFrom: Mock }>(() => ({
  mockFrom: vi.fn<
    (table: string) => {
      select: () => SelectChain;
      insert: (data?: unknown) => InsertChain;
      update: (data: unknown) => { eq: ReturnType<typeof vi.fn> };
    }
  >(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(a[0] as string)) },
}));

/**
 * Todos os helpers abaixo usam o chain canônico (`makeChain`), que aceita
 * qualquer profundidade de encadeamento do PostgREST. Isso evita que a suíte
 * quebre sempre que um serviço ganha um novo `.eq()` (ex.: isolamento de tenant).
 */
function setupChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const chain = makeChain({ data, error });
  mockFrom.mockReturnValue(chain);
  return {
    chain,
    selectFn: chain.select,
    orderFn: chain.order,
    eqFn: chain.eq,
    insertFn: chain.insert,
    updateFn: chain.update,
    singleFn: chain.single,
  };
}

const setupOrderChain = setupChain;
const setupPagamentosChain = setupChain;
const setupEqResolveChain = setupChain;
const setupSelectOrderChain = setupChain;
const setupInsertSingleChain = setupChain;
const setupInsertDirectChain = (error: { message: string; code?: string } | null = null) => setupChain(null, error);

/** Chain isolado (não registrado no mockFrom) para uso com mockReturnValueOnce. */
function makeStandaloneChain(data: unknown, error: { message: string; code?: string } | null = null) {
  const chain = makeChain({ data, error });
  return { chain, selectFn: chain.select, eqFn: chain.eq, singleFn: chain.single, updateFn: chain.update };
}

const makeFetchSingleMock = makeStandaloneChain;
const makeUpdateSingleMock = makeStandaloneChain;

// ─── listarCampanhas ──────────────────────────────────────────────────────────

describe('premiacoesService.listarCampanhas', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns campanhas without empresa filter', async () => {
    const records = [{ id: '00000000-0000-4000-8000-000000000002', nome: 'Campanha Q1' }];
    setupOrderChain(records);
    expect(await premiacoesService.listarCampanhas(EMPRESA_ID)).toEqual(records);
  });

  it('returns empty array when data is null', async () => {
    setupOrderChain(null as never);
    expect(await premiacoesService.listarCampanhas(EMPRESA_ID)).toEqual([]);
  });

  it('filters by empresa_id when provided', async () => {
    const { chain } = setupOrderChain([]);
    await premiacoesService.listarCampanhas('00000000-0000-4000-8000-000000000001');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', '00000000-0000-4000-8000-000000000001');
  });

  it('throws on DB error', async () => {
    setupOrderChain([], { message: 'fail' });
    await expect(premiacoesService.listarCampanhas(EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── listarRegras ─────────────────────────────────────────────────────────────

describe('premiacoesService.listarRegras', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns regras for campanha', async () => {
    const records = [{ id: 'r1', campanha_id: '00000000-0000-4000-8000-000000000002' }];
    const { eqFn } = setupEqResolveChain(records);
    const result = await premiacoesService.listarRegras('00000000-0000-4000-8000-000000000002', EMPRESA_ID);
    expect(result).toEqual(records);
    expect(eqFn).toHaveBeenCalledWith('campanha_id', '00000000-0000-4000-8000-000000000002');
  });

  it('returns empty array when data is null', async () => {
    setupEqResolveChain(null as never);
    expect(await premiacoesService.listarRegras('00000000-0000-4000-8000-000000000002', EMPRESA_ID)).toEqual([]);
  });
});

// ─── listarPagamentos ─────────────────────────────────────────────────────────

describe('premiacoesService.listarPagamentos', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns pagamentos without filters', async () => {
    const records = [{ id: 'pg1' }];
    setupPagamentosChain(records);
    expect(await premiacoesService.listarPagamentos(undefined, EMPRESA_ID)).toEqual(records);
  });

  it('filters by campanha_id when provided', async () => {
    const { chain } = setupPagamentosChain([]);
    await premiacoesService.listarPagamentos('00000000-0000-4000-8000-000000000002', EMPRESA_ID);
    expect(chain.eq).toHaveBeenCalledWith('campanha_id', '00000000-0000-4000-8000-000000000002');
  });

  it('escopa por empresa_id via join !inner na campanha', async () => {
    const { chain } = setupPagamentosChain([]);
    await premiacoesService.listarPagamentos(undefined, '00000000-0000-4000-8000-000000000001');
    expect(chain.eq).toHaveBeenCalledWith('campanha.empresa_id', '00000000-0000-4000-8000-000000000001');
  });

  it('returns empty array when data is null', async () => {
    setupPagamentosChain(null as never);
    expect(await premiacoesService.listarPagamentos(undefined, EMPRESA_ID)).toEqual([]);
  });
});

// ─── criarCampanha ────────────────────────────────────────────────────────────

describe('premiacoesService.criarCampanha', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('inserts and returns new campanha', async () => {
    const created = { id: 'c-new', nome: 'Nova Campanha' };
    const { insertFn } = setupInsertSingleChain(created);
    const result = await premiacoesService.criarCampanha({
      nome: 'Nova Campanha',
      empresa_id: '00000000-0000-4000-8000-000000000001',
      data_inicio: '2026-01-01',
      data_fim: '2026-12-31',
    });
    expect(insertFn).toHaveBeenCalledWith({
      nome: 'Nova Campanha',
      empresa_id: '00000000-0000-4000-8000-000000000001',
      data_inicio: '2026-01-01',
      data_fim: '2026-12-31',
    });
    expect(result).toEqual(created);
  });

  it('throws on DB error', async () => {
    setupInsertSingleChain(null, { message: 'fail' });
    await expect(
      premiacoesService.criarCampanha({
        nome: 'X',
        empresa_id: '00000000-0000-4000-8000-000000000001',
        data_inicio: '2026-01-01',
        data_fim: '2026-12-31',
      })
    ).rejects.toBeDefined();
  });
});

// ─── rascunhos de campanha ────────────────────────────────────────────────────

describe('premiacoesService.lancarRascunhoCampanha / excluirRascunhoCampanha', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('lançar só atualiza rascunho da empresa para ativo', async () => {
    const { updateFn, eqFn } = setupChain([{ id: 'c1' }]);
    await premiacoesService.lancarRascunhoCampanha('c1', EMPRESA_ID);
    expect(updateFn).toHaveBeenCalledWith({ status: 'ativo' });
    expect(eqFn).toHaveBeenCalledWith('id', 'c1');
    expect(eqFn).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
    expect(eqFn).toHaveBeenCalledWith('status', 'rascunho');
  });

  it('lançar com 0 linhas afetadas lança erro', async () => {
    setupChain([]);
    await expect(premiacoesService.lancarRascunhoCampanha('c1', EMPRESA_ID)).rejects.toThrow(/Rascunho não encontrado/);
  });

  it('excluir só apaga rascunho da empresa', async () => {
    const { chain, eqFn } = setupChain([{ id: 'c1' }]);
    mockFrom.mockReturnValueOnce(makeChain({ data: [], error: null }));
    await premiacoesService.excluirRascunhoCampanha('c1', EMPRESA_ID);
    expect(chain.delete).toHaveBeenCalled();
    expect(eqFn).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
    expect(eqFn).toHaveBeenCalledWith('status', 'rascunho');
  });

  it('excluir recusa rascunho com pagamentos (cascade) sem chamar delete', async () => {
    const { chain } = setupChain([{ id: 'p1' }]);
    await expect(premiacoesService.excluirRascunhoCampanha('c1', EMPRESA_ID)).rejects.toThrow(/pagamentos vinculados/);
    expect(mockFrom).toHaveBeenCalledWith('premiacoes_pagamentos');
    expect(chain.delete).not.toHaveBeenCalled();
  });

  it('excluir com 0 linhas afetadas lança erro', async () => {
    setupChain([]);
    await expect(premiacoesService.excluirRascunhoCampanha('c1', EMPRESA_ID)).rejects.toThrow(
      /Rascunho não encontrado/
    );
  });
});

// ─── criarRegra ───────────────────────────────────────────────────────────────

describe('premiacoesService.criarRegra', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('inserts and returns new regra', async () => {
    const created = { id: 'r-new', titulo: 'metas' };
    const { insertFn } = setupInsertSingleChain(created);
    const result = await premiacoesService.criarRegra({
      campanha_id: '00000000-0000-4000-8000-000000000006',
      titulo: 'metas',
      tipo_calculo: 'valor_fixo',
    });
    expect(insertFn).toHaveBeenCalledWith({
      campanha_id: '00000000-0000-4000-8000-000000000006',
      titulo: 'metas',
      tipo_calculo: 'valor_fixo',
    });
    expect(result).toEqual(created);
  });
});

// ─── atualizarStatusPagamento ────────────────────────────────────────────────

describe('premiacoesService.atualizarStatusPagamento', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('fetches, updates and returns pagamento', async () => {
    const original = { id: 'pg1', historico_mudancas: [] };
    const updated = { id: 'pg1', status: 'aprovado' };
    const fetchMock = makeFetchSingleMock(original);
    const updateMock = makeUpdateSingleMock(updated);
    mockFrom.mockReturnValueOnce(fetchMock.chain);
    mockFrom.mockReturnValueOnce(updateMock.chain);

    const result = await premiacoesService.atualizarStatusPagamento('pg1', 'aprovado', EMPRESA_ID, 1000);
    expect(fetchMock.eqFn).toHaveBeenCalledWith('id', 'pg1');
    expect(updateMock.eqFn).toHaveBeenCalledWith('id', 'pg1');
    expect(result).toEqual(updated);
  });

  it('throws when fetch fails', async () => {
    const fetchMock = makeFetchSingleMock(null, { message: 'fail' });
    mockFrom.mockReturnValueOnce(fetchMock.chain);
    await expect(premiacoesService.atualizarStatusPagamento('pg1', 'aprovado', EMPRESA_ID)).rejects.toBeDefined();
  });

  it('sends notification for rejeitado status', async () => {
    const original = { id: 'pg1', historico_mudancas: [] };
    const updated = { id: 'pg1', status: 'rejeitado' };
    const fetchMock = makeFetchSingleMock(original);
    const updateMock = makeUpdateSingleMock(updated);
    const notifChain = makeChain({ error: null });
    const notifInsertFn = notifChain.insert;
    mockFrom.mockReturnValueOnce(fetchMock.chain);
    mockFrom.mockReturnValueOnce(updateMock.chain);
    // Lookup de empresa via pagamento → campanha (sem empresa → destinatário null)
    mockFrom.mockReturnValueOnce(makeChain({ data: null, error: null }));
    mockFrom.mockReturnValueOnce(notifChain);

    await premiacoesService.atualizarStatusPagamento('pg1', 'rejeitado', EMPRESA_ID);
    expect(notifInsertFn).toHaveBeenCalled();
  });
});

// ─── reconciliarFolha ─────────────────────────────────────────────────────────

describe('premiacoesService.reconciliarFolha', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('sets status conciliado when valores match', async () => {
    const original = { id: 'pg1', valor_aprovado: 1000, historico_mudancas: [] };
    const updated = { id: 'pg1', status: 'pago', status_conciliacao: 'conciliado' };
    const fetchMock = makeFetchSingleMock(original);
    const updateMock = makeUpdateSingleMock(updated);
    mockFrom.mockReturnValueOnce(fetchMock.chain);
    mockFrom.mockReturnValueOnce(updateMock.chain);

    const result = await premiacoesService.reconciliarFolha('pg1', 1000, EMPRESA_ID);
    expect(result).toEqual(updated);
  });

  /* A trilha deste evento é do SERVIDOR: o gatilho
     `tr_auditoria_premiacoes_pagamentos` grava em `premiacoes_auditoria` no
     mesmo UPDATE. O insert que existia aqui nunca gravou -- `authenticated`
     não tem GRANT de INSERT nessa tabela (append-only) -- e o teste anterior
     afirmava justamente essa escrita impossível. */
  it('não escreve em premiacoes_auditoria pelo cliente (quem audita é o gatilho)', async () => {
    const original = { id: 'pg1', valor_aprovado: 1000, historico_mudancas: [] };
    const updated = { id: 'pg1', status: 'pago', status_conciliacao: 'conciliado' };
    mockFrom.mockReturnValueOnce(makeFetchSingleMock(original).chain);
    mockFrom.mockReturnValueOnce(makeUpdateSingleMock(updated).chain);

    await premiacoesService.reconciliarFolha('pg1', 1000, EMPRESA_ID);
    expect(mockFrom.mock.calls.flat()).not.toContain('premiacoes_auditoria');
  });

  it('throws when fetch fails', async () => {
    const fetchMock = makeFetchSingleMock(null, { message: 'fail' });
    mockFrom.mockReturnValueOnce(fetchMock.chain);
    await expect(premiacoesService.reconciliarFolha('pg1', 1000, EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── listarAuditoria ──────────────────────────────────────────────────────────

describe('premiacoesService.listarAuditoria', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns auditoria records filtradas por tenant (ids de pagamento da empresa)', async () => {
    const records = [{ id: 'a1', acao: 'INSERT', entidade_tipo: 'pagamento', entidade_id: 'pg1' }];
    mockFrom.mockReturnValueOnce(makeChain({ data: records, error: null }));
    mockFrom.mockReturnValueOnce(makeChain({ data: [{ id: 'pg1' }], error: null }));
    expect(await premiacoesService.listarAuditoria(undefined, EMPRESA_ID)).toEqual([
      { id: 'a1', acao: 'criacao', entidade_tipo: 'pagamento', entidade_id: 'pg1' },
    ]);
  });

  it('normaliza TG_TABLE_NAME/TG_OP gravados pelo trigger', async () => {
    mockFrom.mockReturnValueOnce(
      makeChain({
        data: [{ id: 'a1', acao: 'UPDATE', entidade_tipo: 'premiacoes_pagamentos', entidade_id: 'pg1' }],
        error: null,
      })
    );
    mockFrom.mockReturnValueOnce(makeChain({ data: [{ id: 'pg1' }], error: null }));
    expect(await premiacoesService.listarAuditoria(undefined, EMPRESA_ID)).toEqual([
      { id: 'a1', acao: 'alteracao', entidade_tipo: 'pagamento', entidade_id: 'pg1' },
    ]);
  });

  it('inclui evento de campanha somente quando a campanha é da empresa', async () => {
    mockFrom.mockReturnValueOnce(
      makeChain({
        data: [
          { id: 'a1', acao: 'INSERT', entidade_tipo: 'premiacoes_campanhas', entidade_id: 'camp-minha' },
          { id: 'a2', acao: 'INSERT', entidade_tipo: 'premiacoes_campanhas', entidade_id: 'camp-outra' },
        ],
        error: null,
      })
    );
    mockFrom.mockReturnValueOnce(makeChain({ data: [], error: null }));
    const campanhasChain = makeChain({ data: [{ id: 'camp-minha' }], error: null });
    mockFrom.mockReturnValueOnce(campanhasChain);
    const result = await premiacoesService.listarAuditoria(undefined, EMPRESA_ID);
    expect(result).toEqual([{ id: 'a1', acao: 'criacao', entidade_tipo: 'campanha', entidade_id: 'camp-minha' }]);
    expect(campanhasChain.eq).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
  });

  it('inclui evento de regra quando a campanha da regra é da empresa', async () => {
    mockFrom.mockReturnValueOnce(
      makeChain({
        data: [
          { id: 'a1', acao: 'INSERT', entidade_tipo: 'premiacoes_regras', entidade_id: 'reg-minha' },
          { id: 'a2', acao: 'INSERT', entidade_tipo: 'premiacoes_regras', entidade_id: 'reg-outra' },
        ],
        error: null,
      })
    );
    mockFrom.mockReturnValueOnce(makeChain({ data: [], error: null }));
    mockFrom.mockReturnValueOnce(
      makeChain({
        data: [
          { id: 'reg-minha', campanha_id: 'camp-minha' },
          { id: 'reg-outra', campanha_id: 'camp-outra' },
        ],
        error: null,
      })
    );
    const campanhasChain = makeChain({ data: [{ id: 'camp-minha' }], error: null });
    mockFrom.mockReturnValueOnce(campanhasChain);
    const result = await premiacoesService.listarAuditoria(undefined, EMPRESA_ID);
    expect(result).toEqual([{ id: 'a1', acao: 'criacao', entidade_tipo: 'regra', entidade_id: 'reg-minha' }]);
    expect(campanhasChain.eq).toHaveBeenCalledWith('empresa_id', EMPRESA_ID);
    expect(campanhasChain.in).toHaveBeenCalledWith('id', ['camp-minha', 'camp-outra']);
  });

  it('descarta evento de tabela não mapeada na trilha', async () => {
    mockFrom.mockReturnValueOnce(
      makeChain({
        data: [{ id: 'a1', acao: 'INSERT', entidade_tipo: 'premiacoes_metas', entidade_id: 'x1' }],
        error: null,
      })
    );
    mockFrom.mockReturnValueOnce(makeChain({ data: [], error: null }));
    expect(await premiacoesService.listarAuditoria(undefined, EMPRESA_ID)).toEqual([]);
  });

  it('filtra fora auditoria de pagamentos de OUTRA empresa', async () => {
    mockFrom.mockReturnValueOnce(
      makeChain({
        data: [
          { id: 'a1', entidade_tipo: 'pagamento', entidade_id: 'pg-meu' },
          { id: 'a2', entidade_tipo: 'pagamento', entidade_id: 'pg-outro' },
        ],
        error: null,
      })
    );
    mockFrom.mockReturnValueOnce(makeChain({ data: [{ id: 'pg-meu' }], error: null }));
    const result = await premiacoesService.listarAuditoria(undefined, EMPRESA_ID);
    expect(result).toEqual([{ id: 'a1', entidade_tipo: 'pagamento', entidade_id: 'pg-meu' }]);
  });

  it('filters by entidade_id when provided', async () => {
    const auditChain = makeChain({
      data: [{ id: 'a2', acao: 'UPDATE', entidade_tipo: 'pagamento', entidade_id: 'pg1' }],
      error: null,
    });
    mockFrom.mockReturnValueOnce(auditChain);
    mockFrom.mockReturnValueOnce(makeChain({ data: [{ id: 'pg1' }], error: null }));
    await premiacoesService.listarAuditoria('pg1', EMPRESA_ID);
    expect(auditChain.eq).toHaveBeenCalledWith('entidade_id', 'pg1');
  });
});

// ─── salvarCenarioROI ─────────────────────────────────────────────────────────

describe('premiacoesService.salvarCenarioROI', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('inserts cenario and returns result', async () => {
    const created = { id: 'roi-new' };
    const { insertFn } = setupInsertSingleChain(created);
    const cenario = {
      name: 'Teste ROI',
      employees: 100,
      avgSalary: 5000,
      bonusPercent: 10,
      performanceLevel: 80,
      retentionImpact: 5,
      totalBudget: 50000,
      savings: 10000,
      roi: 20,
    };
    const result = await premiacoesService.salvarCenarioROI(cenario, EMPRESA_ID);
    expect(insertFn).toHaveBeenCalled();
    expect(result).toEqual(created);
  });

  it('throws on DB error', async () => {
    setupInsertSingleChain(null, { message: 'fail' });
    await expect(premiacoesService.salvarCenarioROI({} as CenarioROIInput, EMPRESA_ID)).rejects.toBeDefined();
  });
});

// ─── listarCenariosROI ────────────────────────────────────────────────────────

describe('premiacoesService.listarCenariosROI', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('returns cenarios ordered by created_at desc', async () => {
    const records = [{ id: 'roi1' }];
    const { orderFn } = setupSelectOrderChain(records);
    const result = await premiacoesService.listarCenariosROI(EMPRESA_ID);
    expect(result).toEqual(records);
    expect(orderFn).toHaveBeenCalledWith('created_at', { ascending: false });
  });
});

// ─── enviarNotificacaoCritica ─────────────────────────────────────────────────

describe('premiacoesService.enviarNotificacaoCritica', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('inserts into notificacoes and returns true', async () => {
    const { insertFn } = setupInsertDirectChain();
    const result = await premiacoesService.enviarNotificacaoCritica('pagamento_aprovado', { id: 'pg1' });
    expect(insertFn).toHaveBeenCalled();
    expect(result).toBe(true);
  });
});

// ─── exportarRelatorio — filtro de período e paginação ───────────────────────

/** Builder mínimo com `range` que resolve uma página diferente por chamada. */
function makePagedBuilder(pages: { data: unknown[] }[]) {
  const range = vi.fn();
  for (const page of pages) range.mockResolvedValueOnce({ data: page.data, error: null });
  const generated = new Map<string, ReturnType<typeof vi.fn>>();
  const proxy = new Proxy({} as Record<string, unknown>, {
    get(_t, prop) {
      if (typeof prop === 'symbol' || prop === 'then') return undefined;
      if (prop === 'range') return range;
      const key = prop as string;
      if (!generated.has(key))
        generated.set(
          key,
          vi.fn(() => proxy)
        );
      return generated.get(key);
    },
  });
  return { proxy, range, generated };
}

describe('premiacoesService.exportarRelatorio — período', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('aplica fronteira do mês no filtro YYYY-MM (Dez→Jan)', async () => {
    const { chain } = setupPagamentosChain([]);
    await premiacoesService.exportarRelatorio({ empresaId: EMPRESA_ID, periodo: '2026-12' });
    expect(chain.gte).toHaveBeenCalledWith('data_pagamento', '2026-12-01');
    expect(chain.lt).toHaveBeenCalledWith('data_pagamento', '2027-01-01');
  });

  it('aplica fronteira do mês em mês não-dezembro', async () => {
    const { chain } = setupPagamentosChain([]);
    await premiacoesService.exportarRelatorio({ empresaId: EMPRESA_ID, periodo: '2026-01' });
    expect(chain.gte).toHaveBeenCalledWith('data_pagamento', '2026-01-01');
    expect(chain.lt).toHaveBeenCalledWith('data_pagamento', '2026-02-01');
  });

  it('período sem-data filtra por data_pagamento IS NULL', async () => {
    const { chain } = setupPagamentosChain([]);
    await premiacoesService.exportarRelatorio({ empresaId: EMPRESA_ID, periodo: PERIODO_SEM_DATA });
    // `.or()` em vez de `.is()`: o bridge deployado descarta {op:'is',value:null}.
    expect(chain.or).toHaveBeenCalledWith('data_pagamento.is.null');
    expect(chain.is).not.toHaveBeenCalled();
    expect(chain.gte).not.toHaveBeenCalled();
    expect(chain.lt).not.toHaveBeenCalled();
  });

  it('ignora período malformado (nenhum filtro de data)', async () => {
    const { chain } = setupPagamentosChain([]);
    await premiacoesService.exportarRelatorio({ empresaId: EMPRESA_ID, periodo: 'abc' });
    expect(chain.gte).not.toHaveBeenCalled();
    expect(chain.lt).not.toHaveBeenCalled();
    expect(chain.is).not.toHaveBeenCalled();
  });
});

describe('premiacoesService.buscarPagamentosTodos — paginação', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('busca a segunda página quando a primeira tem exatamente 1000 registros', async () => {
    const pagina1 = Array.from({ length: 1000 }, (_, i) => ({ id: `pg-${i}` }));
    const pagina2 = [{ id: 'pg-1000' }];
    const { proxy, range } = makePagedBuilder([{ data: pagina1 }, { data: pagina2 }]);
    mockFrom.mockReturnValue(proxy);

    const result = await premiacoesService.exportarRelatorio({ empresaId: EMPRESA_ID });
    expect(result).toHaveLength(1001);
    expect(range).toHaveBeenCalledTimes(2);
    expect(range).toHaveBeenNthCalledWith(1, 0, 999);
    expect(range).toHaveBeenNthCalledWith(2, 1000, 1999);
  });

  it('para na primeira página quando vem menos de 1000', async () => {
    const pagina1 = [{ id: 'pg-0' }, { id: 'pg-1' }];
    const { proxy, range } = makePagedBuilder([{ data: pagina1 }]);
    mockFrom.mockReturnValue(proxy);

    const result = await premiacoesService.exportarRelatorio({ empresaId: EMPRESA_ID });
    expect(result).toHaveLength(2);
    expect(range).toHaveBeenCalledTimes(1);
  });
});
