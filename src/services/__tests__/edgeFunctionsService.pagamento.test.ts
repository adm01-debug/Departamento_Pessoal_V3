import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  EdgeFunctionInvokeError,
  edgeFunctionsService,
  mensagemPagamento,
  type ItemCnabRemessa,
} from '../edgeFunctionsService';

const { mockInvoke, mockGenericExecute } = vi.hoisted(() => ({
  mockInvoke: vi.fn(),
  mockGenericExecute: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));

vi.mock('@/lib/circuitBreaker', () => ({
  bitrixBreaker: { execute: vi.fn() },
  resendBreaker: { execute: vi.fn() },
  genericBreaker: { execute: mockGenericExecute },
}));

const EMPRESA = '11111111-1111-4111-8111-111111111111';
const LOTE = '22222222-2222-4222-8222-222222222222';

const item: ItemCnabRemessa = {
  nome_favorecido: 'FULANO DE TAL',
  cpf_cnpj_favorecido: '12345678901',
  banco_favorecido: '001',
  agencia_favorecido: '1234',
  conta_favorecido: '123456',
  valor_centavos: 250_000,
  data_pagamento: '2026-03-05',
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGenericExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
});

describe('edgeFunctionsService.cnabRemessa (QA-068)', () => {
  it('envia o corpo no contrato da edge e devolve o sequencial reservado', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        success: true,
        id: 'r1',
        sequencial_arquivo: 7,
        total_itens: 1,
        total_centavos: 250_000,
        integrity_hash: 'abc',
      },
      error: null,
    });
    const r = await edgeFunctionsService.cnabRemessa({
      empresaId: EMPRESA,
      bancoCodigo: '001',
      itens: [item],
      idempotencyKey: `cnab-${EMPRESA}-folha-1`,
    });
    expect(mockInvoke).toHaveBeenCalledWith('cnab-remessa', {
      body: {
        empresa_id: EMPRESA,
        banco_codigo: '001',
        itens: [item],
        idempotency_key: `cnab-${EMPRESA}-folha-1`,
      },
      headers: expect.objectContaining({ 'x-csrf-token': expect.any(String) }),
    });
    expect(r.sequencial_arquivo).toBe(7);
  });

  it('omite idempotency_key quando não há chave', async () => {
    mockInvoke.mockResolvedValue({ data: { success: true }, error: null });
    await edgeFunctionsService.cnabRemessa({ empresaId: EMPRESA, bancoCodigo: '237', itens: [item] });
    const body = mockInvoke.mock.calls[0][1].body as Record<string, unknown>;
    expect('idempotency_key' in body).toBe(false);
  });

  it('propaga 403 de AAL2 como EdgeFunctionInvokeError com o code', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('invoke'),
      response: new Response(JSON.stringify({ error: { code: 'AAL2_REQUIRED', message: 'MFA obrigatório' } }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      }),
    });
    await expect(
      edgeFunctionsService.cnabRemessa({ empresaId: EMPRESA, bancoCodigo: '001', itens: [item] })
    ).rejects.toMatchObject({ code: 'AAL2_REQUIRED', status: 403 });
  });
});

describe('edgeFunctionsService.pixLote / aprovarPixLote (QA-068)', () => {
  it('cria o lote com action "criar"', async () => {
    mockInvoke.mockResolvedValue({
      data: { success: true, lote_id: LOTE, exige_dupla_aprovacao: true, integrity_hash: 'h' },
      error: null,
    });
    const r = await edgeFunctionsService.pixLote({
      empresaId: EMPRESA,
      itens: [{ tipo_chave: 'email', chave_pix: 'a@b.com', valor_centavos: 1000 }],
      valorTotalCentavos: 1000,
    });
    expect(mockInvoke).toHaveBeenCalledWith('pix-lote', {
      body: {
        action: 'criar',
        empresa_id: EMPRESA,
        itens: [{ tipo_chave: 'email', chave_pix: 'a@b.com', valor_centavos: 1000 }],
        valor_total_centavos: 1000,
      },
      headers: expect.objectContaining({ 'x-csrf-token': expect.any(String) }),
    });
    expect(r.exige_dupla_aprovacao).toBe(true);
  });

  it('aprova mandando só lote_id, sem empresa (a edge resolve pelo lote)', async () => {
    mockInvoke.mockResolvedValue({ data: { success: true, status: 'aprovado_parcial', aprovacoes: 1 }, error: null });
    const r = await edgeFunctionsService.aprovarPixLote({ loteId: LOTE });
    expect(mockInvoke).toHaveBeenCalledWith('pix-lote', {
      body: { action: 'aprovar', lote_id: LOTE },
      headers: expect.objectContaining({ 'x-csrf-token': expect.any(String) }),
    });
    expect(r.status).toBe('aprovado_parcial');
  });
});

describe('mensagemPagamento (QA-068)', () => {
  it('traduz os códigos de negócio das edges', () => {
    const esperado: Array<[string, RegExp]> = [
      ['AAL2_REQUIRED', /duas etapas/],
      ['AMOUNT_ABOVE_LIMIT', /limite/],
      ['LIMIT_EXCEEDED', /itens demais/],
      ['SEGREGATION_OF_DUTIES', /não pode aprová-lo/],
      ['ALREADY_APPROVED', /já aprovou/],
    ];
    for (const [code, re] of esperado) {
      expect(mensagemPagamento(new EdgeFunctionInvokeError('tecnico', { code, status: 409 }))).toMatch(re);
    }
  });

  it('código desconhecido cai na mensagem da edge; erro cru cai na própria mensagem', () => {
    expect(mensagemPagamento(new EdgeFunctionInvokeError('Falhou X', { code: 'OUTRO', status: 400 }))).toBe('Falhou X');
    expect(mensagemPagamento(new Error('rede caiu'))).toBe('rede caiu');
    expect(mensagemPagamento('string')).toMatch(/Não foi possível/);
  });

  it('403 sem código explica a falta de permissão em vez de vazar status', () => {
    expect(mensagemPagamento(new EdgeFunctionInvokeError('forbidden', { status: 403 }))).toMatch(/não tem permissão/);
  });
});
