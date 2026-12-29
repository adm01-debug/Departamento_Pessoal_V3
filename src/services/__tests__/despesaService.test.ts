/**
 * Testes de regressão multi-tenant para despesaService.
 *
 * Regras críticas cobertas:
 *  1. empresaId é OBRIGATÓRIO — chamadas sem ele lançam antes de qualquer query.
 *  2. Toda listagem filtra por empresa_id (defesa em profundidade sobre a RLS).
 *  3. Paginação é aplicada por padrão em .range(0, 499) — nenhuma listagem
 *     "aberta" pode escapar o teto de 500 registros.
 *  4. Parâmetros custom de from/to são respeitados.
 *  5. Ordenação por data_despesa DESC continua estável.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { despesaService } from '../despesaService';
import { supabase } from '@/integrations/supabase/client';

const { mockRpc, mockUpload, mockSignedUrl } = vi.hoisted(() => ({
  mockRpc: vi.fn(),
  mockUpload: vi.fn(),
  mockSignedUrl: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(),
    rpc: mockRpc,
    storage: {
      from: vi.fn(() => ({ upload: mockUpload, createSignedUrl: mockSignedUrl })),
    },
  },
}));

interface ChainSpy {
  from: ReturnType<typeof vi.fn>;
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  order: ReturnType<typeof vi.fn>;
  range: ReturnType<typeof vi.fn>;
}

/**
 * Monta a chain fluente do supabase-js para .from().select().eq().order().range()
 * retornando os spies de cada elo para asserção posterior.
 */
function buildListarChain(result: { data: unknown | null; error: unknown }): ChainSpy {
  const range = vi.fn().mockResolvedValue(result);
  const order = vi.fn(() => ({ range }));
  const eq = vi.fn(() => ({ order, range }));
  const select = vi.fn(() => ({ eq, order, range }));
  const from = supabase.from as unknown as ReturnType<typeof vi.fn>;
  from.mockReturnValue({ select });
  return { from, select, eq, order, range };
}

// ─── métodos de escrita / RPC / storage (onda 12) ──────────────────────────

import { makeChain } from '@/test/chain';

describe('despesaService — escritas e storage', () => {
  const from = () => supabase.from as unknown as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('cancelarPropria chama a função do banco e repassa o motivo da recusa', async () => {
    mockRpc.mockResolvedValueOnce({ data: { id: 'd1', status: 'cancelado' }, error: null });
    await expect(despesaService.cancelarPropria('d1')).resolves.toMatchObject({ status: 'cancelado' });
    expect(mockRpc).toHaveBeenCalledWith('cancelar_despesa_propria', { _despesa_id: 'd1' });

    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'Só dá para cancelar a própria despesa.' } });
    await expect(despesaService.cancelarPropria('d1')).rejects.toThrow('Só dá para cancelar a própria despesa.');
  });

  it('criar: aplica defaults de status/tipo e retorna o registro', async () => {
    from().mockReturnValue(makeChain({ data: { id: 'd1' }, error: null }));
    const d = await despesaService.criar({ empresa_id: 'e1', valor: 10 } as never);
    expect(d.id).toBe('d1');
  });

  it('criar: lança quando insert não retorna registro', async () => {
    from().mockReturnValue(makeChain({ data: null, error: null }));
    await expect(despesaService.criar({ empresa_id: 'e1' } as never)).rejects.toThrow('Nenhum registro de despesa');
  });

  it('aprovar: exige empresaId', async () => {
    await expect(despesaService.aprovar('d1', '')).rejects.toThrow('obrigatório');
  });

  it('aprovar: falha quando despesa não pertence à empresa', async () => {
    from().mockReturnValue(makeChain({ data: null, error: null }));
    await expect(despesaService.aprovar('d1', 'e1')).rejects.toThrow('não encontrada');
  });

  it('aprovar: chama RPC aprovar_despesa após o check de tenant', async () => {
    from().mockReturnValue(makeChain({ data: { id: 'd1' }, error: null }));
    mockRpc.mockResolvedValue({ data: { ok: true }, error: null });
    const r = await despesaService.aprovar('d1', 'e1', 'ok');
    expect(mockRpc).toHaveBeenCalledWith('aprovar_despesa', {
      _despesa_id: 'd1',
      _observacoes: 'ok',
    });
    expect(r).toEqual({ ok: true });
  });

  it.each([
    ['aprovar', 'Despesa não encontrada ou não pode ser aprovada', () => despesaService.aprovar('d1', 'e1')],
    [
      'rejeitar',
      'Despesa não encontrada ou não pode ser rejeitada',
      () => despesaService.rejeitar('d1', 'e1', 'motivo'),
    ],
  ])('%s: recusa do banco vira explicação', async (_acao, message, decidir) => {
    from().mockReturnValue(makeChain({ data: { id: 'd1' }, error: null }));
    mockRpc.mockResolvedValue({ data: null, error: { message } });
    await expect(decidir()).rejects.toThrow('login ainda não está ligado');
  });

  it('rejeitar: exige motivo com 3+ caracteres', async () => {
    await expect(despesaService.rejeitar('d1', 'e1', 'x')).rejects.toThrow('mínimo 3');
  });

  it('rejeitar: chama RPC rejeitar_despesa', async () => {
    from().mockReturnValue(makeChain({ data: { id: 'd1' }, error: null }));
    mockRpc.mockResolvedValue({ data: { ok: true }, error: null });
    await despesaService.rejeitar('d1', 'e1', 'fora da política');
    expect(mockRpc).toHaveBeenCalledWith('rejeitar_despesa', {
      _despesa_id: 'd1',
      _motivo: 'fora da política',
    });
  });

  it('marcarPago: atualiza status para pago e retorna a linha', async () => {
    from().mockReturnValue(makeChain({ data: { id: 'd1', status: 'pago' }, error: null }));
    const d = await despesaService.marcarPago('d1', 'e1');
    expect(d?.status).toBe('pago');
  });

  // Etapa 157: o filtro de status mora no banco, não na tela. Sem ele, uma aba
  // aberta antes da rejeição pagava a despesa que já havia sido recusada.
  it('marcarPago: restringe o UPDATE a despesa aprovada', async () => {
    const chain = makeChain({ data: { id: 'd1', status: 'pago' }, error: null });
    from().mockReturnValue(chain);
    await despesaService.marcarPago('d1', 'e1');
    expect(chain.eq).toHaveBeenCalledWith('status', 'aprovado');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'e1');
  });

  it('marcarPago: falha alto quando a despesa já não está aprovada (zero linhas)', async () => {
    from().mockReturnValue(makeChain({ data: null, error: null }));
    await expect(despesaService.marcarPago('d1', 'e1')).rejects.toThrow();
  });

  // `integrarFolha` lê a folha antes de escrever (folha fechada não recebe
  // reembolso) e depois exige que o UPDATE case com uma despesa aprovada.
  it('integrarFolha: grava folha_id quando a folha está aberta', async () => {
    from()
      .mockReturnValueOnce(makeChain({ data: { status: 'aberta' }, error: null }))
      .mockReturnValueOnce(makeChain({ data: { id: 'd1', status: 'integrado_folha', folha_id: 'f1' }, error: null }));
    const d = await despesaService.integrarFolha('d1', 'f1', 'e1');
    expect(d).toMatchObject({ status: 'integrado_folha', folha_id: 'f1' });
  });

  it('integrarFolha: recusa folha fechada', async () => {
    from().mockReturnValue(makeChain({ data: { status: 'fechada' }, error: null }));
    await expect(despesaService.integrarFolha('d1', 'f1', 'e1')).rejects.toThrow(/fechada/i);
  });

  it('integrarFolha: recusa folha de outra empresa (sem match na pré-checagem)', async () => {
    from().mockReturnValue(makeChain({ data: null, error: null }));
    await expect(despesaService.integrarFolha('d1', 'f1', 'e1')).rejects.toThrow(/não encontrada/i);
  });

  it('integrarFolha: lança quando a despesa não está mais aprovada (update sem match)', async () => {
    from()
      .mockReturnValueOnce(makeChain({ data: { status: 'calculada' }, error: null }))
      .mockReturnValueOnce(makeChain({ data: null, error: null }));
    await expect(despesaService.integrarFolha('d1', 'f1', 'e1')).rejects.toThrow(/Nada foi integrado/i);
  });

  it('integrarFolha: exige empresa_id', async () => {
    await expect(despesaService.integrarFolha('d1', 'f1', '')).rejects.toThrow(/empresa_id/);
  });

  it('excluir: propaga erro do delete', async () => {
    from().mockReturnValue(makeChain({ data: null, error: { message: 'boom' } }));
    await expect(despesaService.excluir('d1', 'e1')).rejects.toEqual({ message: 'boom' });
  });

  it('uploadComprovante: envia para o bucket e grava comprovante_url', async () => {
    mockUpload.mockResolvedValue({ error: null });
    from().mockReturnValue(makeChain({ data: null, error: null }));
    const file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'nota.pdf', { type: 'application/pdf' });
    const path = await despesaService.uploadComprovante('e1', 'd1', file);
    expect(path).toMatch(/^e1\/d1\/.+\.pdf$/);
    expect(mockUpload).toHaveBeenCalledWith(path, file, { upsert: false });
  });

  it('uploadComprovante: propaga erro do upload sem gravar no banco', async () => {
    mockUpload.mockResolvedValue({ error: { message: 'quota' } });
    const file = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'nota.pdf', { type: 'application/pdf' });
    await expect(despesaService.uploadComprovante('e1', 'd1', file)).rejects.toEqual({
      message: 'quota',
    });
    expect(from()).not.toHaveBeenCalled();
  });

  it('getComprovanteUrl: devolve a URL assinada', async () => {
    mockSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://s' }, error: null });
    expect(await despesaService.getComprovanteUrl('p')).toBe('https://s');
  });

  it('getComprovanteUrl: devolve null em erro', async () => {
    mockSignedUrl.mockResolvedValue({ data: null, error: { message: 'x' } });
    expect(await despesaService.getComprovanteUrl('p')).toBeNull();
  });

  it('listarLog: retorna o log da despesa', async () => {
    from().mockReturnValue(makeChain({ data: [{ id: 'l1' }], error: null }));
    const logs = await despesaService.listarLog('d1');
    expect(logs).toEqual([{ id: 'l1' }]);
  });
});

describe('despesaService.listar — isolamento multi-tenant', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lança erro quando empresaId é string vazia (multi-tenant guard)', async () => {
    await expect(despesaService.listar('')).rejects.toThrow(/empresaId é obrigatório/i);
    // Nenhuma query deve ter sido disparada
    expect(supabase.from as unknown as ReturnType<typeof vi.fn>).not.toHaveBeenCalled();
  });

  it('lança erro quando empresaId é undefined (via bypass de tipo)', async () => {
    await expect((despesaService.listar as unknown as (id?: string) => Promise<unknown[]>)(undefined)).rejects.toThrow(
      /empresaId é obrigatório/i
    );
    expect(supabase.from as unknown as ReturnType<typeof vi.fn>).not.toHaveBeenCalled();
  });

  it('lança erro quando empresaId é null (via bypass de tipo)', async () => {
    await expect((despesaService.listar as unknown as (id: unknown) => Promise<unknown[]>)(null)).rejects.toThrow(
      /empresaId é obrigatório/i
    );
    expect(supabase.from as unknown as ReturnType<typeof vi.fn>).not.toHaveBeenCalled();
  });

  it('filtra por empresa_id EXATO fornecido', async () => {
    const chain = buildListarChain({ data: [], error: null });
    await despesaService.listar('empresa-abc');

    expect(chain.from).toHaveBeenCalledWith('despesas');
    expect(chain.eq).toHaveBeenCalledWith('empresa_id', 'empresa-abc');
    // Só um .eq esperado — nada de filtros implícitos escondidos
    expect(chain.eq).toHaveBeenCalledTimes(1);
  });

  it('aplica .range(0, 499) por padrão (teto de paginação de 500)', async () => {
    const chain = buildListarChain({ data: [], error: null });
    await despesaService.listar('empresa-abc');

    expect(chain.range).toHaveBeenCalledTimes(1);
    expect(chain.range).toHaveBeenCalledWith(0, 499);
  });

  it('ordena por data_despesa DESC (mais recentes primeiro)', async () => {
    const chain = buildListarChain({ data: [], error: null });
    await despesaService.listar('empresa-abc');

    expect(chain.order).toHaveBeenCalledWith('data_despesa', { ascending: false });
  });

  it('respeita from/to customizados para paginação', async () => {
    const chain = buildListarChain({ data: [], error: null });
    await despesaService.listar('empresa-abc', { from: 500, to: 999 });

    expect(chain.range).toHaveBeenCalledWith(500, 999);
  });

  it('respeita from customizado com to default', async () => {
    const chain = buildListarChain({ data: [], error: null });
    await despesaService.listar('empresa-abc', { from: 100 });

    // from customizado, to volta ao default 499
    expect(chain.range).toHaveBeenCalledWith(100, 499);
  });

  it('propaga erro do Supabase (não engole silenciosamente)', async () => {
    buildListarChain({ data: null, error: new Error('RLS negou acesso') });
    await expect(despesaService.listar('empresa-abc')).rejects.toThrow(/RLS negou acesso/);
  });

  it('retorna [] quando data é null (contrato seguro para consumidores)', async () => {
    buildListarChain({ data: null, error: null });
    const rows = await despesaService.listar('empresa-abc');
    expect(rows).toEqual([]);
  });

  it('retorna os dados quando query é bem-sucedida', async () => {
    const fake = [
      { id: '1', empresa_id: 'empresa-abc', valor: 100 },
      { id: '2', empresa_id: 'empresa-abc', valor: 250 },
    ];
    buildListarChain({ data: fake, error: null });
    const rows = await despesaService.listar('empresa-abc');
    expect(rows).toEqual(fake);
  });

  it('nunca dispara query cross-tenant: chamadas paralelas mantêm filtros isolados', async () => {
    const chain = buildListarChain({ data: [], error: null });
    await Promise.all([
      despesaService.listar('empresa-A'),
      despesaService.listar('empresa-B'),
      despesaService.listar('empresa-C'),
    ]);

    const calls = chain.eq.mock.calls.map((c) => c[1]);
    expect(calls.sort()).toEqual(['empresa-A', 'empresa-B', 'empresa-C']);
    // Cada uma teve seu próprio range default aplicado
    expect(chain.range).toHaveBeenCalledTimes(3);
    for (const call of chain.range.mock.calls) {
      expect(call).toEqual([0, 499]);
    }
  });
});
