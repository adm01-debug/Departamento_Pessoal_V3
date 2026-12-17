import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockFrom, mockRpc } = vi.hoisted(() => ({ mockFrom: vi.fn(), mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: mockRpc },
}));

import { provisoesService, totalizarProvisoes, type ProvisaoListada } from '../provisoesService';

/** `.select().eq().eq()` resolvendo na última chamada, como o PostgREST. */
function chainProvisoes(data: unknown[] | null, error: unknown = null) {
  const eq2 = vi.fn().mockResolvedValue({ data, error });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  return { select: vi.fn().mockReturnValue({ eq: eq1 }) };
}

describe('provisoesService.listarProvisoes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: [], error: null });
  });

  it('exige empresa e competência', async () => {
    await expect(provisoesService.listarProvisoes('', '2026-12')).rejects.toThrow('empresa_id');
    await expect(provisoesService.listarProvisoes('emp-1', '')).rejects.toThrow('competência');
  });

  it('não consulta os nomes quando não há provisão gravada', async () => {
    mockFrom.mockReturnValue(chainProvisoes([]));
    const linhas = await provisoesService.listarProvisoes('emp-1', '2026-12');
    expect(linhas).toEqual([]);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('resolve o nome do colaborador e ordena por nome', async () => {
    mockFrom.mockReturnValue(
      chainProvisoes([
        {
          id: 'p2',
          colaborador_id: 'c2',
          competencia: '2026-12',
          valor_13_salario: 100,
          valor_ferias: 133.33,
          encargos_provisao: 81.2,
          valor_total: 314.53,
        },
        {
          id: 'p1',
          colaborador_id: 'c1',
          competencia: '2026-12',
          valor_13_salario: 250,
          valor_ferias: 333.33,
          encargos_provisao: 203,
          valor_total: 786.33,
        },
      ])
    );
    mockRpc.mockResolvedValue({
      data: [
        { id: 'c1', nome_completo: 'Ana Souza' },
        { id: 'c2', nome_completo: 'Bruno Lima' },
      ],
      error: null,
    });

    const linhas = await provisoesService.listarProvisoes('emp-1', '2026-12');

    expect(linhas.map((l) => l.colaborador_nome)).toEqual(['Ana Souza', 'Bruno Lima']);
    expect(linhas[0].valor_total).toBe(786.33);
  });

  it('não esconde a linha quando o colaborador some do RPC de RH', async () => {
    mockFrom.mockReturnValue(
      chainProvisoes([
        {
          id: 'p9',
          colaborador_id: 'desligado',
          competencia: '2026-12',
          valor_13_salario: 10,
          valor_ferias: 13,
          encargos_provisao: 8,
          valor_total: 31,
        },
      ])
    );
    mockRpc.mockResolvedValue({ data: [], error: null });

    const linhas = await provisoesService.listarProvisoes('emp-1', '2026-12');

    expect(linhas).toHaveLength(1);
    expect(linhas[0].colaborador_nome).toBe('Colaborador não identificado');
  });

  it('propaga o erro da leitura em vez de devolver lista vazia', async () => {
    mockFrom.mockReturnValue(chainProvisoes(null, { message: 'permission denied' }));
    await expect(provisoesService.listarProvisoes('emp-1', '2026-12')).rejects.toMatchObject({
      message: 'permission denied',
    });
  });
});

describe('totalizarProvisoes', () => {
  const linha = (over: Partial<ProvisaoListada>): ProvisaoListada => ({
    id: 'x',
    colaborador_id: 'c',
    colaborador_nome: 'C',
    competencia: '2026-12',
    valor_13_salario: 0,
    valor_ferias: 0,
    encargos_provisao: 0,
    valor_total: 0,
    ...over,
  });

  it('soma vazio sem quebrar', () => {
    expect(totalizarProvisoes([])).toEqual({
      valor_13_salario: 0,
      valor_ferias: 0,
      encargos_provisao: 0,
      valor_total: 0,
    });
  });

  it('soma arredondando em 2 casas (sem 0.1+0.2=0.30000000000000004)', () => {
    const totais = totalizarProvisoes([
      linha({ valor_13_salario: 0.1, valor_total: 0.1 }),
      linha({ valor_13_salario: 0.2, valor_total: 0.2 }),
    ]);
    expect(totais.valor_13_salario).toBe(0.3);
    expect(totais.valor_total).toBe(0.3);
  });
});
