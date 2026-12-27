import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';

const { mockFrom, mockToast, mockItemUpsert, mockFolhaUpdate, mockIn } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockToast: { error: vi.fn() },
  mockItemUpsert: vi.fn(),
  mockFolhaUpdate: vi.fn(),
  mockIn: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

vi.mock('sonner', () => ({ toast: { error: mockToast.error } }));

vi.mock('@/utils/folhaCalc', () => ({
  folhaCalc: {
    processar: vi.fn().mockReturnValue({
      proventos: 3000,
      descontos: 500,
      liquido: 2500,
      inss: 300,
      irrf: 150,
      fgts: 240,
      detalheEventos: [],
      horasExtras: 0,
    }),
  },
}));

vi.mock('@/utils/folha/pontoIntegracaoUtils', () => ({
  pontoIntegracaoUtils: {
    intervalToDecimal: vi.fn().mockReturnValue(0),
  },
}));

import {
  calculoLoteService,
  COLABORADOR_FOLHA_SELECT,
  EVENTO_VARIAVEL_SELECT,
  PENSAO_FOLHA_SELECT,
} from '../calculoLoteService';

const colaboradoresMock = [
  {
    id: 'c1',
    nome_completo: 'Ana Silva',
    salario_base: 3000,
    jornada_horas_mensais: '220',
    dependentes: [],
  },
];

function buildSupabaseChain(overrides: Record<string, unknown> = {}) {
  const defaults: Record<string, unknown> = {
    colaboradores: { data: colaboradoresMock, error: null },
    v_colaboradores_pii_projetada: { data: colaboradoresMock, error: null },
    folhas_pagamento: { data: { id: 'folha-1', status: 'aberta' }, error: null },
    registros_ponto: { data: [], error: null },
    beneficios_colaborador: { data: [], error: null },
    eventos_variaveis: { data: [], error: null },
    folha_itens: { data: null, error: null },
    folha_itens_select: { data: [], error: null },
    folha_auditoria: { data: null, error: null },
    folha_update: { data: [{ id: 'folha-1' }], error: null },
  };
  const results = { ...defaults, ...overrides };

  return (table: string) => {
    const writeResult = results[table] ?? { data: null, error: null };
    const result = table === 'folha_itens' ? results.folha_itens_select : writeResult;
    const maybeSingle = vi.fn().mockResolvedValue(result);
    const single = vi.fn().mockResolvedValue(result);
    const upsert =
      table === 'folha_itens' ? mockItemUpsert.mockResolvedValue(writeResult) : vi.fn().mockResolvedValue(writeResult);
    const insert = vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({ single }),
      then: (fn: (v?: unknown) => unknown) => Promise.resolve(writeResult).then(fn),
    });
    const updateResult = results.folha_update;
    const update =
      table === 'folhas_pagamento'
        ? mockFolhaUpdate.mockReturnValue({
            eq: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockResolvedValue(updateResult),
                then: (fn: (v?: unknown) => unknown) => Promise.resolve(updateResult).then(fn),
              }),
            }),
          })
        : vi.fn();
    const gte = vi.fn().mockReturnValue({ lte: vi.fn().mockResolvedValue(result) });
    const lte = vi.fn().mockResolvedValue(result);
    const porLista = { in: () => porLista, then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn) };
    const eq = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ maybeSingle }),
        maybeSingle,
        gte,
        then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
      }),
      maybeSingle,
      gte,
      in: () => porLista,
      then: (fn: (v?: unknown) => unknown) => Promise.resolve(result).then(fn),
    });
    const select = vi.fn().mockReturnValue({ eq, maybeSingle, single, gte, lte });
    const order = vi.fn().mockReturnValue({ range: vi.fn().mockResolvedValue(result) });
    return { select, insert, update, upsert, eq, order };
  };
}

const EMPRESA_ID = 'emp-1';
const erroDoLote = async (): Promise<unknown> =>
  calculoLoteService.processarLote(EMPRESA_ID, '2026-11').catch((e: unknown) => e);

// Etapa 121 (RN-15, RN-16): a guarda de recálculo existia e era removível
// sem que nada ficasse vermelho. Estes casos travam a regressão: qualquer
// status fora de aberta|calculada e qualquer item pago recusam ANTES de
// gravar, sem upsert em folha_itens e sem update no header.
describe('calculoLoteService — trava de folha paga', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFrom.mockImplementation(buildSupabaseChain());
  });

  it('recusa folha paga sem gravar item nem tocar o header', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({ folhas_pagamento: { data: { id: 'folha-1', status: 'paga' }, error: null } })
    );
    const erro = await erroDoLote();
    expect((erro as Error).message).toContain('paga');
    expect(mockItemUpsert).not.toHaveBeenCalled();
    expect(mockFolhaUpdate).not.toHaveBeenCalled();
  });

  it('recusa folha fechada sem gravar item', async () => {
    mockFrom.mockImplementation(
      buildSupabaseChain({ folhas_pagamento: { data: { id: 'folha-1', status: 'fechada' }, error: null } })
    );
    const erro = await erroDoLote();
    expect((erro as Error).message.length).toBeGreaterThan(0);
    expect(mockItemUpsert).not.toHaveBeenCalled();
  });
});
