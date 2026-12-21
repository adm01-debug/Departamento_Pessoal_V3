import { describe, it, expect, vi, beforeEach } from 'vitest';
import { deepChain } from '@/test/deepChain';
import { contabilidadeService, type LancamentoComContas } from '../contabilidadeService';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...a: unknown[]) => deepChain(mockFrom(...a)) },
}));

vi.mock('@/utils/dateLocal', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/utils/dateLocal')>()),
  todayLocalISO: () => '2026-07-24',
}));

// select → eq → order → resolvedValue
function setupSelectEqOrder(data: unknown, error: { message: string; code?: string } | null = null) {
  const orderFn = vi.fn().mockResolvedValue({ data, error });
  const eqFn = vi.fn().mockReturnValue({ order: orderFn });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn, orderFn };
}

// select → eq → resolvedValue (no order)
function setupSelectEq(data: unknown, error: { message: string; code?: string } | null = null) {
  const eqFn = vi.fn().mockResolvedValue({ data, error });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockReturnValue({ select: selectFn });
  return { selectFn, eqFn };
}

// A `empresas` é lida por `.eq('id', ...).single()` — devolve CNPJ formatado de propósito,
// para provar que o 0000 sai só com dígitos.
const EMPRESA = { cnpj: '12.345.678/0001-99', razao_social: 'EMPRESA TESTE LTDA' };
function setupEmpresa() {
  const singleFn = vi.fn().mockResolvedValue({ data: EMPRESA, error: null });
  const eqFn = vi.fn().mockReturnValue({ single: singleFn });
  const selectFn = vi.fn().mockReturnValue({ eq: eqFn });
  mockFrom.mockImplementation((tabela: string) => ({ select: selectFn, tabela }));
  return { selectFn, eqFn, singleFn };
}

// ─── listLancamentos ──────────────────────────────────────────────────────────

describe('contabilidadeService.listLancamentos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns lancamentos ordered by data_lancamento desc', async () => {
    const records = [{ id: 'l1', valor: 5000 }];
    const { orderFn } = setupSelectEqOrder(records);
    const result = await contabilidadeService.listLancamentos('emp-1');
    expect(result).toEqual(records);
    expect(orderFn).toHaveBeenCalledWith('data_lancamento', { ascending: false });
  });

  it('returns empty array when data is null', async () => {
    setupSelectEqOrder(null as never);
    expect(await contabilidadeService.listLancamentos('emp-1')).toEqual([]);
  });

  it('throws on DB error', async () => {
    setupSelectEqOrder([], { message: 'fail' });
    await expect(contabilidadeService.listLancamentos('emp-1')).rejects.toBeDefined();
  });
});

// ─── listPlanoContas ──────────────────────────────────────────────────────────

describe('contabilidadeService.listPlanoContas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns plano de contas ordered by codigo', async () => {
    const records = [{ id: 'pc1', codigo: '1.1.01.001', nome: 'Caixa' }];
    const { orderFn } = setupSelectEqOrder(records);
    const result = await contabilidadeService.listPlanoContas('emp-1');
    expect(result).toEqual(records);
    expect(orderFn).toHaveBeenCalledWith('codigo');
  });

  it('returns empty array when data is null', async () => {
    setupSelectEqOrder(null as never);
    expect(await contabilidadeService.listPlanoContas('emp-1')).toEqual([]);
  });

  it('throws on DB error', async () => {
    setupSelectEqOrder([], { message: 'fail' });
    await expect(contabilidadeService.listPlanoContas('emp-1')).rejects.toBeDefined();
  });
});

// ─── gerarLancamentosFolha ────────────────────────────────────────────────────

describe('contabilidadeService.gerarLancamentosFolha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function setupGerarMocks(folha: unknown, plano: unknown[], insertError: { message: string } | null = null) {
    // 1st call: folhas_pagamento.select.eq.single
    const singleFn = vi.fn().mockResolvedValue({ data: folha, error: null });
    const eqFolha = vi.fn().mockReturnValue({ single: singleFn });
    const selectFolha = vi.fn().mockReturnValue({ eq: eqFolha });

    // 2nd call: plano_contas.select.eq → returns plano array
    const eqPlano = vi.fn().mockResolvedValue({ data: plano, error: null });
    const selectPlano = vi.fn().mockReturnValue({ eq: eqPlano });

    // 3rd call: lancamentos_contabeis.insert
    const insertFn = vi.fn().mockResolvedValue({ error: insertError });

    mockFrom
      .mockReturnValueOnce({ select: selectFolha })
      .mockReturnValueOnce({ select: selectPlano })
      .mockReturnValueOnce({ insert: insertFn });

    return { singleFn, eqPlano, insertFn };
  }

  const folha = { id: 'f1', competencia: '2026-07', total_liquido: 50000 };
  const plano = [
    { id: 'pc1', codigo: '2.1.01.001', nome: 'Salários a Pagar' },
    { id: 'pc2', codigo: '3.1.01.001', nome: 'Despesa de Salários' },
  ];

  it('inserts lancamento with correct debit/credit accounts', async () => {
    const { insertFn } = setupGerarMocks(folha, plano);
    await contabilidadeService.gerarLancamentosFolha('emp-1', 'f1');
    expect(insertFn).toHaveBeenCalledWith([
      expect.objectContaining({
        empresa_id: 'emp-1',
        folha_id: 'f1',
        valor: 50000,
        conta_debito_id: 'pc2',
        conta_credito_id: 'pc1',
        origem: 'folha',
        status: 'pendente',
      }),
    ]);
  });

  it('throws when plano de contas is incomplete', async () => {
    const incompletePlano = [{ id: 'pc1', codigo: '2.1.01.001' }]; // missing 3.1.01.001
    setupGerarMocks(folha, incompletePlano);
    await expect(contabilidadeService.gerarLancamentosFolha('emp-1', 'f1')).rejects.toThrow(
      'Plano de contas incompleto'
    );
  });

  it('throws wrapped error when insert fails', async () => {
    const { insertFn } = setupGerarMocks(folha, plano, { message: 'insert failed' });
    void insertFn; // referenced via mock
    await expect(contabilidadeService.gerarLancamentosFolha('emp-1', 'f1')).rejects.toThrow();
  });
});

// ─── exportarSPED ─────────────────────────────────────────────────────────────

describe('contabilidadeService.exportarSPED', () => {
  let listSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    vi.clearAllMocks();
    setupEmpresa();
  });
  afterEach(() => {
    listSpy?.mockRestore();
  });

  it('generates SPED file with header and footer', async () => {
    const records = [
      {
        id: 'l1',
        data_lancamento: '2026-07-01',
        valor: 1000,
        conta_debito: { codigo: '3.1' },
        conta_credito: { codigo: '2.1' },
      },
    ] as unknown as LancamentoComContas[];
    listSpy = vi.spyOn(contabilidadeService, 'listLancamentos').mockResolvedValue(records);
    const sped = await contabilidadeService.exportarSPED('emp-1');
    expect(sped).toContain('|0000|LECD|');
    expect(sped).toContain('|9999|');
    expect(sped).toContain('|I200|00001|');
  });

  it('returns SPED with only header and footer when no lancamentos', async () => {
    listSpy = vi.spyOn(contabilidadeService, 'listLancamentos').mockResolvedValue([]);
    const sped = await contabilidadeService.exportarSPED('emp-1');
    expect(sped).toContain('|0000|LECD|');
    expect(sped).toContain('|9999|');
    expect(sped).not.toContain('|I200|');
  });

  it('throws wrapped error on DB failure', async () => {
    listSpy = vi.spyOn(contabilidadeService, 'listLancamentos').mockRejectedValue(new Error('DB fail'));
    await expect(contabilidadeService.exportarSPED('emp-1')).rejects.toThrow('Falha ao exportar SPED');
  });

  it('nao emite reticencias literais em campo obrigatorio', async () => {
    const records = [
      {
        id: 'l1',
        data_lancamento: '2026-07-01',
        valor: 1000,
        descricao: 'Provisao de Folha',
        conta_debito: { codigo: '3.1.01.001', nome: 'Despesa' },
        conta_credito: { codigo: '2.1.01.001', nome: 'Salarios a pagar' },
      },
    ] as unknown as LancamentoComContas[];
    listSpy = vi.spyOn(contabilidadeService, 'listLancamentos').mockResolvedValue(records);

    const sped = await contabilidadeService.exportarSPED('emp-1');

    expect(sped).not.toContain('...');
  });

  it('fecha o 9999 com a contagem total de linhas do arquivo', async () => {
    const records = [
      {
        id: 'l1',
        data_lancamento: '2026-07-01',
        valor: 1000,
        descricao: 'Provisao de Folha',
        conta_debito: { codigo: '3.1.01.001', nome: 'Despesa' },
        conta_credito: { codigo: '2.1.01.001', nome: 'Salarios a pagar' },
      },
    ] as unknown as LancamentoComContas[];
    listSpy = vi.spyOn(contabilidadeService, 'listLancamentos').mockResolvedValue(records);

    const sped = await contabilidadeService.exportarSPED('emp-1');
    const linhas = sped.trimEnd().split('\r\n');

    // O 9999 declarou o total e nenhuma linha ficou de fora do fechamento.
    const fechamento = linhas[linhas.length - 1];
    expect(fechamento).toBe(`|9999|${linhas.length}|`);
    expect(linhas.every((l) => l.startsWith('|') && l.endsWith('|'))).toBe(true);
  });

  it('emite 0000 com CNPJ so de digitos e o periodo derivado dos lancamentos', async () => {
    const records = [
      {
        id: 'l1',
        data_lancamento: '2026-03-15',
        valor: 500,
        descricao: 'x',
        conta_debito: { codigo: '3.1', nome: 'A' },
        conta_credito: { codigo: '2.1', nome: 'B' },
      },
    ] as unknown as LancamentoComContas[];
    listSpy = vi.spyOn(contabilidadeService, 'listLancamentos').mockResolvedValue(records);

    const sped = await contabilidadeService.exportarSPED('emp-1');
    const abertura = sped.split('\r\n')[0].split('|');

    expect(abertura[1]).toBe('0000');
    expect(abertura[2]).toBe('LECD');
    expect(abertura[3]).toBe('20260315');
    expect(abertura[4]).toBe('20260315');
    expect(abertura[5]).toBe('EMPRESA TESTE LTDA');
    expect(abertura[6]).toBe('12345678000199'); // CNPJ formatado vira digito puro
  });
});
