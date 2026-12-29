import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Etapa 218 (FA-13): 401 no caminho de dados precisa renovar a sessão e repetir
// a escrita UMA vez; falhando o refresh, encerra a sessão local e leva ao login
// guardando o payload do envio que falhou — nunca um laço de refresh.
vi.stubEnv('VITE_SUPABASE_URL', 'https://test.supabase.co');
vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-key');
vi.stubEnv('VITE_SUPABASE_FUNCTIONS_BASE', 'https://test.supabase.co/functions/v1');

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/services/loggerService', () => ({
  loggerService: { error: vi.fn(), warn: vi.fn() },
}));
const limparSessaoLocalComSync = vi.fn(async () => undefined);
vi.mock('@/lib/sessaoLocal', () => ({
  limparSessaoLocalComSync: () => limparSessaoLocalComSync(),
  limparSessaoLocal: vi.fn(),
  IDLE_ACTIVITY_KEY: 'dp_last_activity_at',
  SESSION_FP_KEY: 'dp_session_fp',
}));

const { supabase, supabaseBase, SESSAO_EXPIRADA_MSG, lerRascunhoSessaoExpirada } =
  await vi.importActual<typeof import('../client')>('../client');
const { toast } = await import('sonner');
const { marcarSaidaPedida } = await import('@/lib/saidaPedida');

const BRIDGE_URL = 'https://test.supabase.co/functions/v1/external-db-bridge';
const EMPRESA = '11111111-1111-4111-8111-111111111111';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function sessao(accessToken: string) {
  return { data: { session: { access_token: accessToken } }, error: null };
}

function ultimoBody(fetchMock: ReturnType<typeof vi.fn>) {
  return JSON.parse((fetchMock.mock.calls.at(-1)?.[1]?.body as string) ?? '{}');
}

function ultimoToken(fetchMock: ReturnType<typeof vi.fn>) {
  return (fetchMock.mock.calls.at(-1)?.[1]?.headers as Record<string, string>).Authorization;
}

describe('client.ts — 401 no callBridge (etapa 218)', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let assignMock: ReturnType<typeof vi.fn>;
  let locationOriginal: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.restoreAllMocks();
    limparSessaoLocalComSync.mockClear();
    sessionStorage.clear();
    fetchMock = vi.fn(async () => json({ data: [{ id: 1 }] }));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(supabaseBase.auth, 'getSession').mockResolvedValue(sessao('token-velho') as never);
    assignMock = vi.fn();
    locationOriginal = Object.getOwnPropertyDescriptor(window, 'location');
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: { pathname: '/admissao', search: '?passo=3', origin: 'http://localhost', assign: assignMock },
    });
  });

  afterEach(() => {
    if (locationOriginal) Object.defineProperty(window, 'location', locationOriginal);
  });

  it('401 com refresh válido repete a escrita uma vez com o token novo', async () => {
    fetchMock
      .mockResolvedValueOnce(json({ error: { code: 'UNAUTHORIZED', message: 'JWT expirado' } }, 401))
      .mockResolvedValueOnce(json({ data: [{ id: 'novo' }] }));
    vi.spyOn(supabaseBase.auth, 'refreshSession').mockResolvedValue(sessao('token-novo') as never);

    const { data, error } = await supabase
      .from('colaboradores')
      .insert({
        empresa_id: EMPRESA,
        nome_completo: 'MARIA TESTE',
        cpf: '52998224725',
        cargo: 'Analista',
        departamento: 'RH',
        data_admissao: '2026-01-05',
        data_nascimento: '1990-04-02',
        nome_mae: 'ANA TESTE',
        salario_base: 3500,
        sexo: 'feminino' as const,
        email: 'teste@example.com',
      })
      .select();

    expect(error).toBeNull();
    expect(data).toEqual([{ id: 'novo' }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(BRIDGE_URL);
    expect(ultimoToken(fetchMock)).toBe('Bearer token-novo');
    expect(ultimoBody(fetchMock).table).toBe('colaboradores');
    expect(limparSessaoLocalComSync).not.toHaveBeenCalled();
    expect(assignMock).not.toHaveBeenCalled();
  });

  // Sessão que expira de verdade: ninguém clicou em Sair, e o aviso continua aparecendo.
  it('401 com refresh falhando encerra a sessão, guarda o payload e vai ao login com redirect', async () => {
    fetchMock.mockResolvedValue(json({ error: { code: 'UNAUTHORIZED', message: 'JWT expirado' } }, 401));
    vi.spyOn(supabaseBase.auth, 'refreshSession').mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid Refresh Token' },
    } as never);

    const { data, error } = await supabase
      .from('colaboradores')
      .insert({
        empresa_id: EMPRESA,
        nome_completo: 'MARIA TESTE',
        cpf: '52998224725',
        cargo: 'Analista',
        departamento: 'RH',
        data_admissao: '2026-01-05',
        data_nascimento: '1990-04-02',
        nome_mae: 'ANA TESTE',
        salario_base: 3500,
        sexo: 'feminino' as const,
        email: 'maria@example.com',
      })
      .select();

    expect(data).toBeNull();
    expect(error?.message).toBe(SESSAO_EXPIRADA_MSG);
    // Uma renovação; sem token novo, nada de nova tentativa — sem laço.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((supabaseBase.auth.refreshSession as unknown as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);
    expect(limparSessaoLocalComSync).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(SESSAO_EXPIRADA_MSG, expect.anything());
    expect(assignMock).toHaveBeenCalledWith(
      `/login?reason=sessao_expirada&redirect=${encodeURIComponent('/admissao?passo=3')}`
    );

    const rascunho = lerRascunhoSessaoExpirada('/admissao?passo=3');
    expect(rascunho?.action).toBe('insert');
    expect(rascunho?.target).toBe('colaboradores');
    expect(rascunho?.payload.data).toMatchObject({ empresa_id: EMPRESA, nome_completo: 'MARIA TESTE' });
  });

  it('401 depois de clicar em Sair não vira "sessão expirada"; depois de entrar de novo, volta a valer', async () => {
    fetchMock.mockImplementation(async () => json({ error: { code: 'UNAUTHORIZED', message: 'x' } }, 401));
    vi.spyOn(supabaseBase.auth, 'refreshSession').mockResolvedValue({ data: { session: null }, error: null } as never);
    vi.mocked(toast.error).mockClear();

    marcarSaidaPedida(true);
    const { error } = await supabase.from('empresas').select('id');
    expect(error?.message).toBe(SESSAO_EXPIRADA_MSG);
    expect(assignMock).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();

    marcarSaidaPedida(false);
    await supabase.from('empresas').select('id');
    expect(assignMock).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith(SESSAO_EXPIRADA_MSG, expect.anything());
  });

  it('500 mantém o comportamento anterior: só o backoff de retry, sem redirect', async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockResolvedValue(json({ error: 'boom' }, 500));
      vi.spyOn(supabaseBase.auth, 'refreshSession').mockResolvedValue(sessao('token-novo') as never);

      // A cadeia da bridge só dispara quando é aguardada — dispara antes de
      // avançar os timers, senão o backoff (1s→5s→25s) roda fora do fake clock.
      const pendente = (async () =>
        supabase
          .from('colaboradores')
          .insert({
            empresa_id: EMPRESA,
            nome_completo: 'MARIA TESTE',
            cpf: '52998224725',
            cargo: 'Analista',
            departamento: 'RH',
            data_admissao: '2026-01-05',
            data_nascimento: '1990-04-02',
            nome_mae: 'ANA TESTE',
            salario_base: 3500,
            sexo: 'feminino' as const,
            email: 'ana@example.com',
          })
          .select())();
      await vi.advanceTimersByTimeAsync(31_000);
      const { error } = await pendente;

      expect(error?.message).toBe('boom');
      expect(fetchMock).toHaveBeenCalledTimes(4);
      expect(supabaseBase.auth.refreshSession).not.toHaveBeenCalled();
      expect(limparSessaoLocalComSync).not.toHaveBeenCalled();
      expect(assignMock).not.toHaveBeenCalled();
      expect(toast.error).toHaveBeenCalledWith('Erro ao processar operação no banco de dados.', expect.anything());
    } finally {
      vi.useRealTimers();
    }
  });
});
