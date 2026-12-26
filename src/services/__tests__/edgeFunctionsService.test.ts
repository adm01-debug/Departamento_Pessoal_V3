import { describe, it, expect, vi, beforeEach } from 'vitest';
import { EdgeFunctionInvokeError, edgeFunctionsService, isDefinitiveIdempotencyFailure } from '../edgeFunctionsService';

const { mockInvoke, mockResendExecute, mockGenericExecute, mockGetSession } = vi.hoisted(() => ({
  mockInvoke: vi.fn(),
  mockResendExecute: vi.fn(),
  mockGenericExecute: vi.fn(),
  mockGetSession: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: mockInvoke }, auth: { getSession: mockGetSession } },
}));

vi.mock('@/lib/functionsUrl', () => ({
  functionUrl: (nome: string) => `/functions/v1/${nome}`,
}));

vi.mock('@/lib/circuitBreaker', () => ({
  resendBreaker: { execute: mockResendExecute },
  genericBreaker: { execute: mockGenericExecute },
}));

// ─── dispararAlertasDP ────────────────────────────────────────────────────────

describe('edgeFunctionsService.dispararAlertasDP', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenericExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
  });

  it('calls invoke with "alertas-dp" and an explicit tenant', async () => {
    mockInvoke.mockResolvedValue({
      data: { success: true, alertas_processados: 3, email_delivery: 'accepted' },
      error: null,
    });
    const result = await edgeFunctionsService.dispararAlertasDP('empresa-1');
    expect(mockInvoke).toHaveBeenCalledWith('alertas-dp', {
      body: { empresaId: 'empresa-1' },
      // Etapa 305: toda invocação carrega o par cookie x header do CSRF.
      headers: { 'x-csrf-token': expect.any(String) },
    });
    expect(result).toEqual({ success: true, alertas_processados: 3, email_delivery: 'accepted' });
  });

  it('uses genericBreaker', async () => {
    mockInvoke.mockResolvedValue({ data: {}, error: null });
    await edgeFunctionsService.dispararAlertasDP('empresa-1');
    expect(mockGenericExecute).toHaveBeenCalled();
    expect(mockResendExecute).not.toHaveBeenCalled();
  });
});

// ─── enviarRelatorioEmail ─────────────────────────────────────────────────────

describe('edgeFunctionsService.enviarRelatorioEmail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockResendExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
  });

  it('calls invoke with "enviar-relatorio" and uses resendBreaker', async () => {
    mockInvoke.mockResolvedValue({ data: { success: true, status: 'sucesso' }, error: null });
    const params = {
      tipoRelatorio: 'folha_resumo' as const,
      formato: 'csv' as const,
      emailDestinatario: 'rh@empresa.com',
      empresaId: 'emp-1',
      competencia: '2026-07',
    };
    const result = await edgeFunctionsService.enviarRelatorioEmail(params);
    expect(mockInvoke).toHaveBeenCalledWith('enviar-relatorio', {
      body: {
        tipoRelatorio: 'folha_resumo',
        formato: 'csv',
        emailDestinatario: 'rh@empresa.com',
        parametros: { empresaId: 'emp-1', competencia: '2026-07' },
      },
      headers: { 'x-csrf-token': expect.any(String) },
    });
    expect(mockResendExecute).toHaveBeenCalled();
    expect(mockGenericExecute).not.toHaveBeenCalled();
    expect(result).toEqual({ success: true, status: 'sucesso' });
  });
});

// ─── corte do Bitrix24 (RB-206) ───────────────────────────────────────────────

describe('corte do Bitrix24 (RB-206)', () => {
  it('o servico nao expoe mais sincronizarBitrix', () => {
    expect('sincronizarBitrix' in edgeFunctionsService).toBe(false);
  });
});

// ─── healthcheck ──────────────────────────────────────────────────────────────

describe('edgeFunctionsService.healthcheck', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    mockGetSession.mockResolvedValue({ data: { session: null } });
  });

  // A edge `healthcheck` só aceita GET; `functions.invoke` é sempre POST e
  // devolvia 405 em toda sonda (cabeçalho, dashboard, diagnóstico).
  it('sonda a edge por GET, sem body e sem functions.invoke', async () => {
    const mockFetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    vi.stubGlobal('fetch', mockFetch);

    const result = await edgeFunctionsService.healthcheck();

    expect(mockInvoke).not.toHaveBeenCalled();
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/functions/v1/healthcheck');
    expect(init.method).toBe('GET');
    expect(init.body).toBeUndefined();
    expect(result).toEqual({ status: 'ok' });
  });

  it('resposta HTTP de erro vira EdgeFunctionInvokeError com status e código', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'limite' } }), { status: 429 })
        )
    );

    await expect(edgeFunctionsService.healthcheck()).rejects.toMatchObject({
      name: 'EdgeFunctionInvokeError',
      status: 429,
      code: 'RATE_LIMITED',
    });
  });
});

// ─── calcularFolha ────────────────────────────────────────────────────────────

describe('edgeFunctionsService.calcularFolha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenericExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
  });

  it('calls invoke with idempotency_key when provided', async () => {
    mockInvoke.mockResolvedValue({ data: { total: 50000 }, error: null });
    await edgeFunctionsService.calcularFolha({
      empresaId: 'emp-1',
      competencia: '2026-07',
      idempotencyKey: 'idem-key-abc',
    });
    expect(mockInvoke).toHaveBeenCalledWith('calcular-folha', {
      body: {
        empresa_id: 'emp-1',
        competencia: '2026-07',
        idempotency_key: 'idem-key-abc',
      },
      headers: { 'x-csrf-token': expect.any(String) },
    });
  });

  it('omits idempotency_key when not provided', async () => {
    mockInvoke.mockResolvedValue({ data: { total: 50000 }, error: null });
    await edgeFunctionsService.calcularFolha({
      empresaId: 'emp-1',
      competencia: '2026-07',
    });
    const invokeBody = (mockInvoke as ReturnType<typeof vi.fn>).mock.calls[0][1].body;
    expect(invokeBody).not.toHaveProperty('idempotency_key');
    expect(invokeBody).toEqual({ empresa_id: 'emp-1', competencia: '2026-07' });
  });
});

// ─── error handling ───────────────────────────────────────────────────────────

describe('edgeFunctionsService error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenericExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
  });

  it('throws wrapped Error when invoke returns a supabase error object', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: { message: 'Function not found' } });
    await expect(edgeFunctionsService.limpezaDados()).rejects.toThrow('Function not found');
  });

  it('preserva status e código de uma rejeição HTTP definitiva', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code' },
      response: new Response(JSON.stringify({ error: 'Folha bloqueada', code: 'PAYROLL_LOCKED' }), { status: 409 }),
    });
    const error = await edgeFunctionsService
      .calcularFolha({
        empresaId: 'emp-1',
        competencia: '2026-07',
        idempotencyKey: 'idem-key',
      })
      .catch((caught) => caught);
    expect(error).toBeInstanceOf(EdgeFunctionInvokeError);
    expect(error).toMatchObject({ status: 409, code: 'PAYROLL_LOCKED', message: 'Folha bloqueada' });
    expect(isDefinitiveIdempotencyFailure(error)).toBe(true);
  });

  it('lê mensagem e código do corpo aninhado de createErrorResponse', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code' },
      response: new Response(
        JSON.stringify({
          error: { code: 'AMOUNT_ABOVE_LIMIT', message: 'Valor excede o limite de 40% do salário base' },
        }),
        { status: 422 }
      ),
    });
    const error = await edgeFunctionsService
      .solicitarAdiantamentoSalarial({
        empresa_id: 'emp-1',
        colaborador_id: 'col-1',
        valor_centavos: 999999,
        competencia: '2026-11',
      })
      .catch((caught) => caught);
    expect(error).toBeInstanceOf(EdgeFunctionInvokeError);
    expect(error).toMatchObject({
      status: 422,
      code: 'AMOUNT_ABOVE_LIMIT',
      message: 'Valor excede o limite de 40% do salário base',
    });
  });

  it('rejeições 4xx de negócio não abrem o circuit breaker compartilhado', async () => {
    const { CircuitBreaker } = await vi.importActual<typeof import('@/lib/circuitBreaker')>('@/lib/circuitBreaker');
    const realBreaker = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 15000 });
    mockGenericExecute.mockImplementation((fn: () => Promise<unknown>) => realBreaker.execute(fn));
    mockInvoke.mockImplementation(async () => ({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code' },
      response: new Response(
        JSON.stringify({
          error: { code: 'AMOUNT_ABOVE_LIMIT', message: 'Valor excede o limite de 40% do salário base' },
        }),
        { status: 422 }
      ),
    }));
    const params = { empresa_id: 'emp-1', colaborador_id: 'col-1', valor_centavos: 999999, competencia: '2026-11' };
    for (let i = 0; i < 4; i++) {
      await expect(edgeFunctionsService.solicitarAdiantamentoSalarial(params)).rejects.toMatchObject({
        status: 422,
        message: 'Valor excede o limite de 40% do salário base',
      });
    }
    expect(mockInvoke).toHaveBeenCalledTimes(4);
    expect(realBreaker.getState()).toBe('CLOSED');

    mockInvoke.mockResolvedValue({ data: { success: true }, error: null });
    await expect(edgeFunctionsService.dispararAlertasDP('emp-1')).resolves.toEqual({ success: true });
  });

  it('erros 5xx continuam abrindo o circuit breaker', async () => {
    const { CircuitBreaker } = await vi.importActual<typeof import('@/lib/circuitBreaker')>('@/lib/circuitBreaker');
    const realBreaker = new CircuitBreaker({ failureThreshold: 3, resetTimeout: 15000 });
    mockGenericExecute.mockImplementation((fn: () => Promise<unknown>) => realBreaker.execute(fn));
    mockInvoke.mockImplementation(async () => ({
      data: null,
      error: { message: 'Edge Function returned a non-2xx status code' },
      response: new Response(JSON.stringify({ error: 'boom' }), { status: 500 }),
    }));
    for (let i = 0; i < 3; i++) {
      await expect(edgeFunctionsService.limpezaDados()).rejects.toThrow('boom');
    }
    expect(realBreaker.getState()).toBe('OPEN');
  });

  it('mantém a chave para estado indeterminado ou falha de transporte', () => {
    expect(
      isDefinitiveIdempotencyFailure(
        new EdgeFunctionInvokeError('reconcile', { status: 409, code: 'IDEMPOTENCY_STATE_INDETERMINATE' })
      )
    ).toBe(false);
    expect(isDefinitiveIdempotencyFailure(new Error('Network timeout'))).toBe(false);
  });

  it('throws wrapped Error when invoke rejects with an exception', async () => {
    mockInvoke.mockRejectedValue(new Error('Network timeout'));
    await expect(edgeFunctionsService.limpezaDados()).rejects.toThrow('Network timeout');
  });

  it('throws wrapped Error with fallback message when invoke error has no message', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: {} });
    await expect(edgeFunctionsService.limpezaDados()).rejects.toThrow(/limpeza/);
  });

  it('throws when breaker itself throws (circuit open)', async () => {
    mockGenericExecute.mockRejectedValue(new Error('Circuit Breaker is OPEN. Integration temporarily unavailable.'));
    await expect(edgeFunctionsService.limpezaDados()).rejects.toThrow('Circuit Breaker is OPEN');
  });
});

// ─── gerarGuias ───────────────────────────────────────────────────────────────

describe('edgeFunctionsService.gerarGuias', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenericExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
  });

  it('envia o contrato da edge: empresa_id + tipo em maiúsculas (todos → TODAS)', async () => {
    mockInvoke.mockResolvedValue({ data: { success: true, guias: [] }, error: null });
    await edgeFunctionsService.gerarGuias({ empresaId: 'emp-1', competencia: '2026-10', tipo: 'todos' });
    expect(mockInvoke).toHaveBeenCalledWith('gerar-guias', {
      body: { empresa_id: 'emp-1', competencia: '2026-10', tipo: 'TODAS' },
      headers: { 'x-csrf-token': expect.any(String) },
    });
  });

  it('mapeia fgts_digital para FGTS_DIGITAL', async () => {
    mockInvoke.mockResolvedValue({ data: { success: true }, error: null });
    await edgeFunctionsService.gerarGuias({ empresaId: 'emp-1', competencia: '2026-10', tipo: 'fgts_digital' });
    expect(mockInvoke.mock.calls[0][1].body.tipo).toBe('FGTS_DIGITAL');
  });

  // A edge `fgts-digital` (tabela guias_fgts_digital + protocolo GFD) ficou
  // órfã por várias ondas: existia hardening, faltava o chamador. Este teste
  // trava o contrato snake_case para que ela não volte a ficar sem consumidor.
  it('gerarGuiaFgtsDigital chama a edge dedicada com contrato snake_case', async () => {
    mockInvoke.mockResolvedValue({
      data: { success: true, id: 'g1', protocolo: 'FGD-1', payload_sha256: 'a'.repeat(64) },
      error: null,
    });
    await edgeFunctionsService.gerarGuiaFgtsDigital({
      empresaId: '11111111-1111-4111-8111-111111111111',
      competencia: '2026-11',
      tipo: 'mensal',
      valorTotalCentavos: 12345,
      vencimento: '2026-12-20',
    });
    expect(mockInvoke).toHaveBeenCalledWith('fgts-digital', {
      // A chave estável (empresa+competência+tipo) viaja no header: é ela que
      // faz a edge reapresentar o registro em vez de reinserir a guia.
      headers: {
        'Idempotency-Key': 'fgts-digital:11111111-1111-4111-8111-111111111111:2026-11:mensal',
        'x-csrf-token': expect.any(String),
      },
      body: {
        empresa_id: '11111111-1111-4111-8111-111111111111',
        competencia: '2026-11',
        tipo: 'mensal',
        valor_total_centavos: 12345,
        vencimento: '2026-12-20',
      },
    });
  });
});

// ─── contrato 422: error.fields[] chega ao formulário ─────────────────────────

describe('handleInvoke x contrato 422 (_shared/contract.ts)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGenericExecute.mockImplementation((fn: (v?: unknown) => unknown) => fn());
  });

  /** Mesmo corpo que `createValidationErrorResponse` devolve na edge function. */
  const resposta422 = (fields: unknown) =>
    new Response(
      JSON.stringify({
        error: { code: 'VALIDATION_ERROR', message: 'Erro de validação nos dados fornecidos', fields },
      }),
      { status: 422, headers: { 'content-type': 'application/json' } }
    );

  it('carrega code, status e fields[] do 422 para o erro lançado', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('Edge Function returned a non-2xx status code'),
      response: resposta422([
        { field: 'empresa_id', message: 'empresa_id obrigatório' },
        { field: 'competencia', message: 'Formato esperado AAAA-MM' },
      ]),
    });

    const erro = await edgeFunctionsService.dispararAlertasDP('empresa-1').then(
      () => null,
      (e: unknown) => e
    );

    expect(erro).toBeInstanceOf(EdgeFunctionInvokeError);
    const invoke = erro as EdgeFunctionInvokeError;
    expect(invoke.status).toBe(422);
    expect(invoke.code).toBe('VALIDATION_ERROR');
    expect(invoke.message).toBe('Erro de validação nos dados fornecidos');
    expect(invoke.fields).toEqual([
      { field: 'empresa_id', message: 'empresa_id obrigatório' },
      { field: 'competencia', message: 'Formato esperado AAAA-MM' },
    ]);
  });

  it('descarta fields malformado em vez de entregar item sem field ou message', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('non-2xx'),
      response: resposta422([
        { field: 'ok', message: 'vale' },
        { field: '' },
        'texto solto',
        null,
        { message: 'sem campo' },
      ]),
    });

    const erro = (await edgeFunctionsService.dispararAlertasDP('empresa-1').catch((e) => e)) as EdgeFunctionInvokeError;
    expect(erro.fields).toEqual([{ field: 'ok', message: 'vale' }]);
  });

  it('erro sem fields não inventa lista vazia', async () => {
    mockInvoke.mockResolvedValue({
      data: null,
      error: new Error('non-2xx'),
      response: new Response(JSON.stringify({ error: { code: 'FORBIDDEN', message: 'sem permissão' } }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      }),
    });

    const erro = (await edgeFunctionsService.dispararAlertasDP('empresa-1').catch((e) => e)) as EdgeFunctionInvokeError;
    expect(erro.code).toBe('FORBIDDEN');
    expect(erro.fields).toBeUndefined();
  });
});
