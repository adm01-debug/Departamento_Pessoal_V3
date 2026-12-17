/**
 * Testes da leitura de provisões na tabela viva (`provisoes_mensais`).
 *
 * `provisoes_mensais` guarda uma linha por colaborador e por tipo, então a
 * tela precisa consolidar `ferias` + `13_salario` na mesma linha. Estes testes
 * cobrem a consolidação, a resolução do nome e o caminho de erro.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockFrom, mockRpc, mockInvoke } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockRpc: vi.fn(),
  mockInvoke: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => mockFrom(...a), rpc: mockRpc, functions: { invoke: mockInvoke } },
}));

import {
  provisoesService,
  totalizarProvisoes,
  consolidarPorColaborador,
  separarEncargos,
  type ProvisaoListada,
} from '../provisoesService';

/** `.select().eq().eq()` resolvendo na última chamada, como o PostgREST. */
function chainProvisoes(data: unknown[] | null, error: unknown = null) {
  const eq2 = vi.fn().mockResolvedValue({ data, error });
  const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
  return { select: vi.fn().mockReturnValue({ eq: eq1 }) };
}

/** Linha crua de `provisoes_mensais`. */
function linha(over: Record<string, unknown>) {
  return {
    id: 'p1',
    colaborador_id: 'c1',
    competencia: '2026-12-01',
    tipo: '13_salario',
    valor_principal: 0,
    encargos_inss: 0,
    encargos_fgts: 0,
    total: 0,
    ...over,
  };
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

  it('lê a tabela viva e não a tabela antiga provisoes_folha', async () => {
    const chain = chainProvisoes([]);
    mockFrom.mockReturnValue(chain);
    await provisoesService.listarProvisoes('emp-1', '2026-12');

    expect(mockFrom).toHaveBeenCalledWith('provisoes_mensais');
    expect(mockFrom).not.toHaveBeenCalledWith('provisoes_folha');
  });

  it('consulta a competência no formato date do banco', async () => {
    const eq2 = vi.fn().mockResolvedValue({ data: [], error: null });
    const eq1 = vi.fn().mockReturnValue({ eq: eq2 });
    mockFrom.mockReturnValue({ select: vi.fn().mockReturnValue({ eq: eq1 }) });
    await provisoesService.listarProvisoes('emp-1', '2026-12');

    expect(eq2).toHaveBeenCalledWith('competencia', '2026-12-01');
  });

  it('não consulta os nomes quando não há provisão gravada', async () => {
    mockFrom.mockReturnValue(chainProvisoes([]));
    const linhas = await provisoesService.listarProvisoes('emp-1', '2026-12');
    expect(linhas).toEqual([]);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('junta 13º e férias do mesmo colaborador numa linha só, ordenado por nome', async () => {
    mockFrom.mockReturnValue(
      chainProvisoes([
        linha({
          id: 'b13',
          colaborador_id: 'c2',
          tipo: '13_salario',
          valor_principal: 100,
          encargos_inss: 26.8,
          encargos_fgts: 8,
          total: 134.8,
        }),
        linha({
          id: 'bfer',
          colaborador_id: 'c2',
          tipo: 'ferias',
          valor_principal: 133.33,
          encargos_inss: 35.73,
          encargos_fgts: 10.67,
          total: 179.73,
        }),
        linha({
          id: 'a13',
          colaborador_id: 'c1',
          tipo: '13_salario',
          valor_principal: 250,
          encargos_inss: 67,
          encargos_fgts: 20,
          total: 337,
        }),
        linha({
          id: 'afer',
          colaborador_id: 'c1',
          tipo: 'ferias',
          valor_principal: 333.33,
          encargos_inss: 89.33,
          encargos_fgts: 26.67,
          total: 449.33,
        }),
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

    expect(linhas).toHaveLength(2);
    expect(linhas.map((l) => l.colaborador_nome)).toEqual(['Ana Souza', 'Bruno Lima']);
    expect(linhas[0].valor_13_salario).toBe(250);
    expect(linhas[0].valor_ferias).toBe(333.33);
    expect(linhas[0].encargos_provisao).toBe(203);
    expect(linhas[0].valor_total).toBe(786.33);
    expect(linhas[0].competencia).toBe('2026-12');
  });

  it('não esconde a linha quando o colaborador some do RPC de RH', async () => {
    mockFrom.mockReturnValue(chainProvisoes([linha({ colaborador_id: 'desligado', total: 31 })]));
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

describe('provisoesService.calcularProvisoesMensais', () => {
  beforeEach(() => vi.clearAllMocks());

  it('delega a gravação para a edge function canônica, sem escrever direto na tabela', async () => {
    mockInvoke.mockResolvedValue({ data: { success: true }, error: null });

    await expect(provisoesService.calcularProvisoesMensais('emp-1', '2026-12')).resolves.toBe(true);

    expect(mockInvoke).toHaveBeenCalledWith('calcular-provisoes', {
      body: { empresa_id: 'emp-1', competencia: '2026-12' },
    });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('devolve undefined quando a function responde sem sucesso', async () => {
    mockInvoke.mockResolvedValue({ data: { success: false }, error: null });
    await expect(provisoesService.calcularProvisoesMensais('emp-1', '2026-12')).resolves.toBeUndefined();
  });

  it('propaga o erro da function', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: { message: 'tenant inválido' } });
    await expect(provisoesService.calcularProvisoesMensais('emp-1', '2026-12')).rejects.toMatchObject({
      message: 'tenant inválido',
    });
  });
});

describe('consolidarPorColaborador', () => {
  it('soma os dois tipos do mesmo colaborador', () => {
    const nomes = new Map([['c1', 'Ana']]);
    const r = consolidarPorColaborador(
      [
        {
          id: 'a',
          colaborador_id: 'c1',
          competencia: '2026-12-01',
          tipo: '13_salario',
          valor_principal: 100,
          encargos_inss: 26.8,
          encargos_fgts: 8,
          total: 134.8,
        },
        {
          id: 'b',
          colaborador_id: 'c1',
          competencia: '2026-12-01',
          tipo: 'ferias',
          valor_principal: 133.33,
          encargos_inss: 35.73,
          encargos_fgts: 10.67,
          total: 179.73,
        },
      ],
      nomes
    );
    expect(r).toHaveLength(1);
    expect(r[0].valor_13_salario).toBe(100);
    expect(r[0].valor_ferias).toBe(133.33);
    expect(r[0].encargos_provisao).toBe(81.2);
    expect(r[0].valor_total).toBe(314.53);
  });

  it('recalcula o total quando o banco não preencheu a coluna', () => {
    const r = consolidarPorColaborador(
      [
        {
          id: 'a',
          colaborador_id: 'c1',
          competencia: '2026-12-01',
          tipo: '13_salario',
          valor_principal: 100,
          encargos_inss: 20,
          encargos_fgts: 8,
          total: null,
        },
      ],
      new Map()
    );
    expect(r[0].valor_total).toBe(128);
  });
});

describe('separarEncargos', () => {
  it('separa INSS/FAP/Terceiros do FGTS', () => {
    expect(separarEncargos(1000)).toEqual({ inss: 268, fgts: 80 });
  });

  it('trata valor inválido como zero', () => {
    expect(separarEncargos(Number.NaN)).toEqual({ inss: 0, fgts: 0 });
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
