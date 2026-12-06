import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  acaoEhSaidaDeDados,
  listarAcessosPii,
  listarOperadores,
  listarSuspeitosPii,
  trilhaParaCsv,
  LIMITE_TRILHA,
} from '../lgpd/trilhaAcessoPiiService';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => mockFrom(...a),
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));

/** Cadeia do PostgREST: cada filtro devolve o próprio builder. */
function setupQuery(data: unknown, error: { message: string } | null = null) {
  const chamadas: { metodo: string; args: unknown[] }[] = [];
  const builder: Record<string, unknown> = {};
  for (const m of ['eq', 'gte', 'lte', 'order']) {
    builder[m] = (...args: unknown[]) => {
      chamadas.push({ metodo: m, args });
      return builder;
    };
  }
  builder.limit = (...args: unknown[]) => {
    chamadas.push({ metodo: 'limit', args });
    return Promise.resolve({ data, error });
  };
  // listarSuspeitosPii termina em .order(), então ele também resolve.
  const order = builder.order as (...a: unknown[]) => unknown;
  builder.order = (...args: unknown[]) => {
    order(...args);
    return Object.assign(Promise.resolve({ data, error }), builder);
  };
  builder.select = (...args: unknown[]) => {
    chamadas.push({ metodo: 'select', args });
    return builder;
  };
  mockFrom.mockReturnValue(builder);
  return chamadas;
}

const EVENTO = {
  id: 'ev-1',
  user_id: 'user-1',
  empresa_id: 'empresa-1',
  tabela: 'colaboradores',
  acao: 'export',
  registro_id: 'colab-9',
  registro_count: 120,
  ip: '203.0.113.7',
  user_agent: 'Mozilla/5.0',
  created_at: '2026-12-01T13:00:00.000Z',
};

describe('trilhaAcessoPiiService', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lê a trilha da empresa, mais recentes primeiro e com teto de linhas', async () => {
    const chamadas = setupQuery([EVENTO]);
    await expect(listarAcessosPii('empresa-1')).resolves.toEqual([EVENTO]);
    expect(mockFrom).toHaveBeenCalledWith('pii_access_logs');
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['empresa_id', 'empresa-1'] });
    expect(chamadas).toContainEqual({ metodo: 'order', args: ['created_at', { ascending: false }] });
    expect(chamadas).toContainEqual({ metodo: 'limit', args: [LIMITE_TRILHA] });
  });

  it('traduz o período para o intervalo fechado do dia', async () => {
    const chamadas = setupQuery([]);
    await listarAcessosPii('empresa-1', { de: '2026-11-01', ate: '2026-11-30' });
    expect(chamadas).toContainEqual({ metodo: 'gte', args: ['created_at', '2026-11-01T00:00:00.000Z'] });
    expect(chamadas).toContainEqual({ metodo: 'lte', args: ['created_at', '2026-11-30T23:59:59.999Z'] });
  });

  it('aplica ação, tabela e operador quando informados', async () => {
    const chamadas = setupQuery([]);
    await listarAcessosPii('empresa-1', { acao: 'export', tabela: 'colaboradores', userId: 'user-1' });
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['acao', 'export'] });
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['tabela', 'colaboradores'] });
    expect(chamadas).toContainEqual({ metodo: 'eq', args: ['user_id', 'user-1'] });
  });

  it('filtro vazio não vira eq(undefined)', async () => {
    const chamadas = setupQuery([]);
    await listarAcessosPii('empresa-1', {});
    const eqs = chamadas.filter((c) => c.metodo === 'eq');
    expect(eqs).toEqual([{ metodo: 'eq', args: ['empresa_id', 'empresa-1'] }]);
    expect(chamadas.some((c) => c.metodo === 'gte' || c.metodo === 'lte')).toBe(false);
  });

  // Sem isso, "permission denied" da policy de admin viraria "nenhum acesso".
  it('propaga erro de leitura em vez de devolver lista vazia', async () => {
    setupQuery(null, { message: 'permission denied for table pii_access_logs' });
    await expect(listarAcessosPii('empresa-1')).rejects.toMatchObject({ message: /permission denied/ });
  });

  it('lê as janelas suspeitas da view, maior volume primeiro', async () => {
    const chamadas = setupQuery([{ user_id: 'user-1', total_registros: 900 }]);
    await expect(listarSuspeitosPii('empresa-1')).resolves.toEqual([{ user_id: 'user-1', total_registros: 900 }]);
    expect(mockFrom).toHaveBeenCalledWith('v_pii_access_suspeitos');
    expect(chamadas).toContainEqual({ metodo: 'order', args: ['total_registros', { ascending: false }] });
  });

  it('resolve nome do operador pela RPC de admin', async () => {
    mockRpc.mockResolvedValue({ data: [{ user_id: 'user-1', nome: 'Ana Souza' }], error: null });
    await expect(listarOperadores()).resolves.toEqual([{ userId: 'user-1', nome: 'Ana Souza' }]);
    expect(mockRpc).toHaveBeenCalledWith('admin_list_profiles');
  });

  it('operador sem nome no profile não quebra a lista', async () => {
    mockRpc.mockResolvedValue({
      data: [
        { user_id: 'user-2', nome: null },
        { user_id: null, nome: 'x' },
      ],
      error: null,
    });
    await expect(listarOperadores()).resolves.toEqual([{ userId: 'user-2', nome: '—' }]);
  });

  it('exportação e download contam como saída de dados; consulta não', () => {
    expect(acaoEhSaidaDeDados('export')).toBe(true);
    expect(acaoEhSaidaDeDados('download')).toBe(true);
    expect(acaoEhSaidaDeDados('select')).toBe(false);
    expect(acaoEhSaidaDeDados(null)).toBe(false);
  });

  describe('trilhaParaCsv', () => {
    it('gera CSV com nome do operador e rótulo em PT-BR', () => {
      const csv = trilhaParaCsv([EVENTO], new Map([['user-1', 'Ana Souza']]));
      const [cab, linha] = csv.split('\n');
      expect(cab).toBe('data_hora;operador;operador_id;acao;tabela;registros;registro_id;ip');
      expect(linha).toBe('2026-12-01T13:00:00.000Z;Ana Souza;user-1;Exportação;colaboradores;120;colab-9;203.0.113.7');
    });

    it('neutraliza injeção de fórmula vinda do nome do operador', () => {
      const csv = trilhaParaCsv([EVENTO], new Map([['user-1', '=HYPERLINK("http://x")']]));
      expect(csv.split('\n')[1]).toContain(`"'=HYPERLINK(""http://x"")"`);
    });

    it('evento sem registro_id e sem ip exporta célula vazia', () => {
      const csv = trilhaParaCsv([{ ...EVENTO, registro_id: null, ip: null }], new Map());
      expect(csv.split('\n')[1]).toBe('2026-12-01T13:00:00.000Z;;user-1;Exportação;colaboradores;120;;');
    });
  });
});
