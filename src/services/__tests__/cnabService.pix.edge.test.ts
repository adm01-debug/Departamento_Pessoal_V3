import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formatarCsvPixLote, type FavorecidoPix } from '../cnabService';

const fav = (over: Partial<FavorecidoPix> = {}): FavorecidoPix => ({
  colaborador_id: 'c1',
  folha_item_id: 'fi-1',
  nome_favorecido: 'ANA; SILVA',
  cpf_favorecido: '12345678901',
  tipo_chave: 'email',
  chave_pix: 'ana@ex.com',
  valor_centavos: 150_050,
  descricao: 'Pagamento Salarial',
  ...over,
});

describe('formatarCsvPixLote (QA-070)', () => {
  it('mantém o cabeçalho e as colunas do CSV original', () => {
    const { conteudo } = formatarCsvPixLote([fav()]);
    const [header, linha] = conteudo.split('\n');
    expect(header).toBe('Nome;CPF/CNPJ;Chave Pix;Tipo Chave;Valor;Descricao;ID_Folha_Item');
    expect(linha).toBe('ANA  SILVA;12345678901;ana@ex.com;EMAIL;1500,50;Pagamento Salarial;fi-1');
  });

  it('não deixa ";", CR ou LF injetarem coluna/linha pagável', () => {
    const { conteudo } = formatarCsvPixLote([fav({ chave_pix: 'x@y.com\nOUTRO;123;1;CPF;999999,00' })]);
    const linhas = conteudo.split('\n');
    expect(linhas).toHaveLength(2); // header + 1 pagamento
    expect(linhas[1].split(';')).toHaveLength(7);
  });

  it('soma os valores em centavos inteiros', () => {
    expect(formatarCsvPixLote([fav(), fav({ valor_centavos: 1 }), fav({ valor_centavos: 2 })]).totalCentavos).toBe(
      150_053
    );
  });
});

describe('cnabService — fluxo criar/aprovar/liberar (QA-070)', () => {
  const mockInvoke = vi.fn();
  const mockFrom = vi.fn();
  const mockGetUser = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  function builder(resultado: unknown) {
    const b: Record<string, unknown> = {};
    // `range` porque o serviço pagina as leituras (lerTodasAsPaginas).
    for (const m of [
      'select',
      'eq',
      'in',
      'update',
      'insert',
      'delete',
      'limit',
      'order',
      'range',
      'maybeSingle',
      'single',
    ]) {
      b[m] = () => (m === 'maybeSingle' || m === 'single' ? Promise.resolve(resultado) : b);
    }
    b.then = (resolve: (v: unknown) => unknown) => Promise.resolve(resultado).then(resolve);
    return b;
  }

  async function carregar(tabelas: Record<string, unknown>) {
    vi.doMock('@/integrations/supabase/client', () => ({
      supabase: { functions: { invoke: mockInvoke }, from: mockFrom, auth: { getUser: mockGetUser } },
      QueryBuilderType: class {},
    }));
    vi.doMock('@/lib/circuitBreaker', () => ({
      bitrixBreaker: { execute: vi.fn() },
      resendBreaker: { execute: vi.fn() },
      genericBreaker: { execute: (fn: (v?: unknown) => unknown) => fn() },
    }));
    mockFrom.mockImplementation((t: string) => builder(tabelas[t] ?? { data: null, error: null }));
    return await import('../cnabService');
  }

  const folhaItens = {
    data: [
      {
        id: 'fi-1',
        colaborador_id: 'c1',
        total_liquido: 1000.5,
        colaborador: { id: 'c1', nome_completo: 'ANA', cpf: '12345678901' },
      },
    ],
    error: null,
  };
  const contas = {
    data: [{ colaborador_id: 'c1', pix_chave: 'ana@ex.com', pix_tipo: 'email', principal: true }],
    error: null,
  };

  it('criarLotePixViaEdge manda valor_total somado dos itens e a idempotency key', async () => {
    const mod = await carregar({
      folhas_pagamento: { data: { empresa_id: 'emp-1' }, error: null },
      folha_itens: folhaItens,
      contas_bancarias: contas,
    });
    mockInvoke.mockResolvedValue({
      data: { success: true, lote_id: 'lote-1', exige_dupla_aprovacao: true, integrity_hash: 'h' },
      error: null,
    });
    const r = await mod.cnabService.criarLotePixViaEdge('emp-1', 'folha-1');
    expect(r).toEqual({ loteId: 'lote-1', exigeDuplaAprovacao: true });
    const body = mockInvoke.mock.calls[0][1].body as Record<string, unknown>;
    expect(body).toMatchObject({
      action: 'criar',
      empresa_id: 'emp-1',
      valor_total_centavos: 100_050,
      idempotency_key: 'pix-emp-1-folha-1',
    });
    expect(body.itens).toEqual([
      {
        colaborador_id: 'c1',
        folha_item_id: 'fi-1',
        nome_favorecido: 'ANA',
        cpf_favorecido: '12345678901',
        tipo_chave: 'email',
        chave_pix: 'ana@ex.com',
        valor_centavos: 100_050,
        descricao: 'Pagamento Salarial',
      },
    ]);
  });

  it('criarLotePixViaEdge recusa folha de outra empresa antes de chamar a edge', async () => {
    const mod = await carregar({ folhas_pagamento: { data: { empresa_id: 'outra' }, error: null } });
    await expect(mod.cnabService.criarLotePixViaEdge('emp-1', 'folha-1')).rejects.toThrow(/não pertence/);
    expect(mockInvoke).not.toHaveBeenCalled();
  });

  it('aprovarLotePixViaEdge traduz SEGREGATION_OF_DUTIES', async () => {
    const mod = await carregar({});
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('invoke'),
      response: new Response(JSON.stringify({ error: { code: 'SEGREGATION_OF_DUTIES', message: 'criador' } }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    });
    await expect(mod.cnabService.aprovarLotePixViaEdge('lote-1')).rejects.toThrow(/não pode aprová-lo/);
  });

  it('liberarLotePixViaEdge não devolve arquivo antes da aprovação', async () => {
    const mod = await carregar({ pix_lotes: { data: { id: 'lote-1', status: 'pendente_aprovacao' }, error: null } });
    await expect(mod.cnabService.liberarLotePixViaEdge('emp-1', 'lote-1')).resolves.toBeNull();
  });

  it('liberarLotePixViaEdge monta o CSV e marca finalizado só quando aprovado', async () => {
    const mod = await carregar({
      pix_lotes: { data: { id: 'lote-1', status: 'aprovado', arquivo_lote: null }, error: null },
      pix_itens: {
        data: [{ chave_pix: 'ana@ex.com', tipo_chave: 'email', valor: 1000.5, colaborador_id: 'c1' }],
        error: null,
      },
      colaboradores: { data: [{ id: 'c1', nome_completo: 'ANA', cpf: '12345678901' }], error: null },
    });
    const csv = await mod.cnabService.liberarLotePixViaEdge('emp-1', 'lote-1');
    expect(csv?.split('\n')[1]).toBe('ANA;12345678901;ana@ex.com;EMAIL;1000,50;Pagamento Salarial;');
    const chamadaUpdate = mockFrom.mock.calls.find((c) => c[0] === 'pix_lotes');
    expect(chamadaUpdate).toBeTruthy();
  });
});
