import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockCriarEvento, mockFrom } = vi.hoisted(() => ({
  mockCriarEvento: vi.fn(),
  mockFrom: vi.fn(),
}));

vi.mock('@/services/esocialService', () => ({ criarEvento: mockCriarEvento }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/services/loggerService', () => ({ loggerService: { warn: vi.fn() } }));

import { gerarEventosSSTDaCompetencia } from '../esocialEventosSST';

// CPF com dígitos verificadores válidos — o validador do eSocial recusa o resto.
const CPF = '52998224725';

/** Encadeia os métodos do PostgREST e resolve no payload da tabela. */
function tabela(rows: unknown[], single: unknown = null) {
  const chain: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'gte', 'lt', 'in', 'contains']) {
    chain[m] = vi.fn(() => chain);
  }
  chain.maybeSingle = vi.fn(async () => ({ data: single, error: null }));
  chain.then = (resolve: (v: unknown) => unknown) => resolve({ data: rows, error: null });
  return chain;
}

function montarBanco(opts: {
  incidentes?: unknown[];
  asos?: unknown[];
  colaboradores?: unknown[];
  eventoExistente?: unknown;
}) {
  mockFrom.mockImplementation((t: string) => {
    if (t === 'sst_incidentes') return tabela(opts.incidentes ?? []);
    if (t === 'asos') return tabela(opts.asos ?? []);
    if (t === 'colaboradores') return tabela(opts.colaboradores ?? []);
    if (t === 'esocial_eventos') return tabela([], opts.eventoExistente ?? null);
    throw new Error(`tabela inesperada: ${t}`);
  });
}

describe('gerarEventosSSTDaCompetencia', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCriarEvento.mockResolvedValue({ id: 'ev-1' });
  });

  it('não cria nada quando a competência não tem acidente nem ASO', async () => {
    montarBanco({});
    const r = await gerarEventosSSTDaCompetencia('emp-1', '2026-12');
    expect(r).toEqual({ criados: 0, pulados: 0, invalidos: 0, erros: 0 });
    expect(mockCriarEvento).not.toHaveBeenCalled();
  });

  it('gera S-2210 a partir de acidente registrado, com data e hora do incidente', async () => {
    montarBanco({
      incidentes: [
        {
          id: 'inc-1',
          colaborador_id: 'col-1',
          data_hora: '2026-12-03T08:30:00',
          tipo: 'acidente_grave',
          local: 'Expedição',
          descricao: 'Queda de caixa',
        },
      ],
      colaboradores: [{ id: 'col-1', cpf: CPF }],
    });

    const r = await gerarEventosSSTDaCompetencia('emp-1', '2026-12');

    expect(r.criados).toBe(1);
    expect(mockCriarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        empresa_id: 'emp-1',
        tipo_evento: 'S-2210',
        competencia: '2026-12',
        dados: expect.objectContaining({
          cpfTrab: CPF,
          dtAcid: '2026-12-03',
          hrAcid: '0830',
          tpAcid: '1',
        }),
      })
    );
  });

  it('não emite CAT para quase-acidente', async () => {
    montarBanco({
      incidentes: [
        {
          id: 'inc-2',
          colaborador_id: 'col-1',
          data_hora: '2026-12-05T10:00:00',
          tipo: 'quase_acidente',
          local: 'Pátio',
          descricao: 'x',
        },
      ],
      colaboradores: [{ id: 'col-1', cpf: CPF }],
    });

    const r = await gerarEventosSSTDaCompetencia('emp-1', '2026-12');
    expect(r.criados).toBe(0);
    expect(mockCriarEvento).not.toHaveBeenCalled();
  });

  it('gera S-2220 do ASO traduzindo tipo e resultado para a Tabela 27', async () => {
    montarBanco({
      asos: [
        {
          id: 'aso-1',
          colaborador_id: 'col-1',
          data_exame: '2026-12-10',
          tipo: 'periodico',
          resultado: 'apto',
          medico_nome: 'Dra. Silva',
          medico_crm: '123456-SP',
        },
      ],
      colaboradores: [{ id: 'col-1', cpf: CPF }],
    });

    const r = await gerarEventosSSTDaCompetencia('emp-1', '2026-12');

    expect(r.criados).toBe(1);
    expect(mockCriarEvento).toHaveBeenCalledWith(
      expect.objectContaining({
        tipo_evento: 'S-2220',
        dados: expect.objectContaining({
          cpfTrab: CPF,
          dtExame: '2026-12-10',
          tpExame: '1',
          resAso: '1',
          medico: { nmMed: 'Dra. Silva', nrCRM: '123456', ufCRM: 'SP' },
        }),
      })
    );
  });

  it('pula o registro cujo evento já existe na competência', async () => {
    montarBanco({
      asos: [
        {
          id: 'aso-1',
          colaborador_id: 'col-1',
          data_exame: '2026-12-10',
          tipo: 'demissional',
          resultado: 'apto',
          medico_nome: null,
          medico_crm: null,
        },
      ],
      colaboradores: [{ id: 'col-1', cpf: CPF }],
      eventoExistente: { id: 'ev-ja-existe' },
    });

    const r = await gerarEventosSSTDaCompetencia('emp-1', '2026-12');
    expect(r).toMatchObject({ criados: 0, pulados: 1 });
    expect(mockCriarEvento).not.toHaveBeenCalled();
  });

  it('conta como inválido o registro sem CPF do colaborador', async () => {
    montarBanco({
      incidentes: [
        {
          id: 'inc-3',
          colaborador_id: 'col-9',
          data_hora: '2026-12-07T09:00:00',
          tipo: 'acidente_leve',
          local: 'Fábrica',
          descricao: 'corte',
        },
      ],
      colaboradores: [],
    });

    const r = await gerarEventosSSTDaCompetencia('emp-1', '2026-12');
    expect(r).toMatchObject({ criados: 0, invalidos: 1 });
    expect(mockCriarEvento).not.toHaveBeenCalled();
  });

  it('cobre a virada de ano no intervalo da competência', async () => {
    montarBanco({});
    await gerarEventosSSTDaCompetencia('emp-1', '2026-12');
    const chamadaIncidentes = mockFrom.mock.results.find((_, i) => mockFrom.mock.calls[i][0] === 'sst_incidentes');
    const chain = chamadaIncidentes?.value as Record<string, ReturnType<typeof vi.fn>>;
    expect(chain.gte).toHaveBeenCalledWith('data_hora', '2026-12-01');
    expect(chain.lt).toHaveBeenCalledWith('data_hora', '2027-01-01');
  });
});
