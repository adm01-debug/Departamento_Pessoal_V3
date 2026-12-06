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

  // A tabela está na TABLE_DENYLIST do gateway: a leitura tem de sair por RPC
  // dedicada, nunca por .from('pii_access_logs').
  it('lê a trilha pela RPC dedicada, com empresa e teto de linhas', async () => {
    mockRpc.mockResolvedValue({ data: [EVENTO], error: null });
    await expect(listarAcessosPii('empresa-1')).resolves.toEqual([EVENTO]);
    expect(mockFrom).not.toHaveBeenCalled();
    expect(mockRpc).toHaveBeenCalledWith('admin_list_pii_access', {
      _empresa_id: 'empresa-1',
      _de: undefined,
      _ate: undefined,
      _acao: undefined,
      _tabela: undefined,
      _user_id: undefined,
      _limite: LIMITE_TRILHA,
    });
  });

  it('traduz o período para o intervalo fechado do dia', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    await listarAcessosPii('empresa-1', { de: '2026-11-01', ate: '2026-11-30' });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_list_pii_access',
      expect.objectContaining({ _de: '2026-11-01T00:00:00.000Z', _ate: '2026-11-30T23:59:59.999Z' })
    );
  });

  it('aplica ação, tabela e operador quando informados', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    await listarAcessosPii('empresa-1', { acao: 'export', tabela: 'colaboradores', userId: 'user-1' });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_list_pii_access',
      expect.objectContaining({ _acao: 'export', _tabela: 'colaboradores', _user_id: 'user-1' })
    );
  });

  // String vazia do <select> viraria filtro `acao = ''` e zeraria a trilha.
  it('filtro vazio não chega ao banco como string vazia', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    await listarAcessosPii('empresa-1', { acao: '', tabela: '', userId: '' });
    expect(mockRpc).toHaveBeenCalledWith(
      'admin_list_pii_access',
      expect.objectContaining({ _acao: undefined, _tabela: undefined, _user_id: undefined })
    );
  });

  // Sem isso, o 42501 da RPC (não é admin nem gestor) viraria "nenhum acesso".
  it('propaga erro de leitura em vez de devolver lista vazia', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: 'TENANT_FORBIDDEN' } });
    await expect(listarAcessosPii('empresa-1')).rejects.toMatchObject({ message: /TENANT_FORBIDDEN/ });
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
