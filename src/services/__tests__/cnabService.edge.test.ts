import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formatarCnab240, type FavorecidoRemessa } from '../cnabService';
import type { CNABConfig } from '../cnabService';

const config: CNABConfig = {
  banco_codigo: '001',
  agencia: '1234',
  agencia_digito: '5',
  conta: '123456',
  conta_digito: '7',
  convenio: '999888',
  nome_empresa: 'EMPRESA TESTE',
};

const favorecido = (over: Partial<FavorecidoRemessa> = {}): FavorecidoRemessa => ({
  colaborador_id: 'c1',
  folha_item_id: 'f1',
  nome_favorecido: 'JOSÉ DA SILVA',
  cpf_cnpj_favorecido: '12345678901',
  banco_favorecido: '001',
  agencia_favorecido: '1111',
  conta_favorecido: '22222',
  valor_centavos: 333_333,
  data_pagamento: '2026-03-05',
  tem_pix: false,
  banco_codigo: '001',
  ...over,
});

describe('formatarCnab240 (QA-069)', () => {
  const out = formatarCnab240({
    config,
    sequencial: 7,
    cnpjEmpresa: '12345678000199',
    remessaId: 'abcdef01-2345-4678-9abc-def012345678',
    favorecidos: [favorecido(), favorecido({ colaborador_id: 'c2', folha_item_id: 'f2', valor_centavos: 100 })],
    dataPagamento: '2026-03-05',
  });
  const linhas = out.conteudo.split('\r\n');

  it('todas as linhas têm exatamente 240 posições (layout FEBRABAN)', () => {
    expect(linhas).toHaveLength(6); // header + lote + 2 detalhes + trailer lote + trailer arquivo
    for (const l of linhas) expect(l).toHaveLength(240);
  });

  it('usa o sequencial reservado no header e no trailer de arquivo', () => {
    expect(linhas[0].substring(157, 163)).toBe('000007');
    // Trailer de arquivo: 3 banco + 5 '99999' + 9 brancos + 6 '000001' + 6 sequencial.
    expect(linhas[5].substring(23, 29)).toBe('000006');
  });

  it('soma os centavos no trailer de lote sem perder 1 centavo', () => {
    expect(out.totalCentavos).toBe(333_433);
    expect(linhas[4].substring(23, 41)).toBe('000000000000333433');
  });

  it('remove acento do favorecido (ASCII posicional)', () => {
    expect(linhas[2]).not.toContain('É');
    expect(linhas[2]).toContain('JOSE DA SILVA');
  });

  it('devolve os itens a gravar com valor em reais e data ISO', () => {
    expect(out.itens).toHaveLength(2);
    expect(out.itens[0]).toMatchObject({
      remessa_id: 'abcdef01-2345-4678-9abc-def012345678',
      valor_pagamento: 3333.33,
      data_pagamento: '2026-03-05',
      status: 'processando',
    });
    expect(out.itens[1].seu_numero).toBe('abcdef01-2');
  });
});

describe('cnabService.generateCNAB240ViaEdge (QA-069)', () => {
  const mockInvoke = vi.fn();
  const mockFrom = vi.fn();
  const mockRpc = vi.fn();

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
  });

  async function carregar() {
    vi.doMock('@/integrations/supabase/client', () => ({
      supabase: { functions: { invoke: mockInvoke }, from: mockFrom, rpc: mockRpc },
      QueryBuilderType: class {},
    }));
    vi.doMock('@/lib/circuitBreaker', () => ({
      bitrixBreaker: { execute: vi.fn() },
      resendBreaker: { execute: vi.fn() },
      genericBreaker: { execute: (fn: (v?: unknown) => unknown) => fn() },
    }));
    return await import('../cnabService');
  }

  /** Encadeamento de builder do supabase: cada elo devolve a si mesmo. */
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

  it('traduz 403 de AAL2 da edge para PT-BR e não formata nada', async () => {
    const mod = await carregar();
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('invoke'),
      response: new Response(JSON.stringify({ error: { code: 'AAL2_REQUIRED', message: 'MFA obrigatório' } }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    });
    mockFrom.mockImplementation((tabela: string) => {
      if (tabela === 'cnab_configuracoes') return builder({ data: config, error: null });
      if (tabela === 'folha_itens') {
        return builder({
          data: [
            {
              id: 'fi-1',
              colaborador_id: 'c1',
              total_liquido: 1000,
              colaborador: { id: 'c1', nome_completo: 'ANA', cpf: '12345678901' },
            },
          ],
          error: null,
        });
      }
      if (tabela === 'contas_bancarias') {
        return builder({
          data: [{ colaborador_id: 'c1', banco_codigo: '001', agencia: '1', conta: '2' }],
          error: null,
        });
      }
      return builder({ data: null, error: null });
    });

    await expect(mod.cnabService.generateCNAB240ViaEdge('emp-1', 'folha-1')).rejects.toThrow(/duas etapas/);
    expect(mockInvoke).toHaveBeenCalledWith('cnab-remessa', expect.objectContaining({ body: expect.anything() }));
    // Nenhuma escrita: a edge recusou antes.
    expect(mockFrom).not.toHaveBeenCalledWith('cnab_itens');
  });
});
