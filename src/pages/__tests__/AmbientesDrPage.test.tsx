import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';

const { mockRpc, mockWrite, dados, papel } = vi.hoisted(() => ({
  mockRpc: vi.fn(),
  mockWrite: vi.fn(),
  dados: {
    ambientes: [] as unknown[],
    erroAmbientes: null as { message: string } | null,
    passos: [] as unknown[],
    backups: [] as unknown[],
  },
  papel: { isAdmin: false },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u-1', name: 'Ana', email: 'ana@x.com' }, isAdmin: papel.isAdmin }),
}));

// Mock do client: SELECT devolve o dado real das tabelas; qualquer ação de
// escrita (insert/update/delete/upsert) é registrada em `mockWrite` para que o
// teste possa provar que a tela não dispara nada além de leitura + auditoria.
vi.mock('@/integrations/supabase/client', () => {
  const criarCadeia = (tabela: string) => {
    const resultado = () => {
      if (tabela === 'dp_environments') return { data: dados.ambientes, error: dados.erroAmbientes };
      if (tabela === 'dp_backup_runbook') return { data: dados.passos, error: null };
      return { data: dados.backups, error: null };
    };
    const chain = {
      select: () => chain,
      order: () => chain,
      in: () => chain,
      eq: () => chain,
      limit: () => Promise.resolve(resultado()),
      insert: (p: unknown) => {
        mockWrite('insert', tabela, p);
        return chain;
      },
      update: (p: unknown) => {
        mockWrite('update', tabela, p);
        return chain;
      },
      upsert: (p: unknown) => {
        mockWrite('upsert', tabela, p);
        return chain;
      },
      delete: () => {
        mockWrite('delete', tabela, null);
        return chain;
      },
      then: (resolve: (v: unknown) => unknown) => Promise.resolve(resultado()).then(resolve),
    };
    return chain;
  };
  return { supabase: { from: (tabela: string) => criarCadeia(tabela), rpc: mockRpc } };
});

import AmbientesDrPage from '../AmbientesDrPage';

const COMANDO_DESTRUTIVO = 'docker stop dp-restore-test && docker rm dp-restore-test';

const PRODUCAO = {
  id: 'env-prod',
  env_name: 'production',
  supabase_ref: 'frjbfeamybqsejlvmqbl',
  description: 'Ambiente de producao ativo.',
  is_production: true,
  ci_allowed: false,
  rto_minutes: 60,
  rpo_minutes: 15,
  notes: null,
  created_at: '2026-01-01T00:00:00Z',
};
const STAGING = {
  ...PRODUCAO,
  id: 'env-stg',
  env_name: 'staging',
  supabase_ref: null,
  description: 'Ambiente de staging.',
  is_production: false,
  ci_allowed: true,
  rto_minutes: 240,
  rpo_minutes: 60,
};

const PASSO_1 = {
  id: 'p-1',
  step_number: 1,
  step_title: 'Verificar status do WAL archiving',
  step_command: 'SELECT * FROM pg_stat_archiver',
  step_notes: 'failed_count deve ser 0.',
  is_destructive: false,
  created_at: '2026-01-01T00:00:00Z',
};
const PASSO_8 = {
  ...PASSO_1,
  id: 'p-8',
  step_number: 8,
  step_title: 'Destruir ambiente de restore apos validacao',
  step_command: COMANDO_DESTRUTIVO,
  step_notes: 'Destruir o ambiente isolado dentro de 24h.',
  is_destructive: true,
};
const PASSO_20 = {
  ...PASSO_1,
  id: 'p-20',
  step_number: 20,
  step_title: 'DR - Declarar incidente e definir RTO alvo',
  step_command: null,
  step_notes: 'RTO: 60min. RPO: 15min.',
  is_destructive: false,
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <AmbientesDrPage />
        </QueryClientProvider>
      </MemoryRouter>
    </HelmetProvider>
  );
}

async function ligarEnsaio(ambiente: 'staging' | 'production') {
  fireEvent.click(await screen.findByRole('switch'));
  fireEvent.click(await screen.findByRole('button', { name: `Usar ${ambiente} no ensaio` }));
}

function abrirPasso(numero: number) {
  const bloco = screen.getByTestId(`passo-${numero}`);
  fireEvent.click(within(bloco).getByText(new RegExp(`#${numero}`)));
  return bloco;
}

describe('AmbientesDrPage — ambientes e RPO', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    papel.isAdmin = false;
    dados.ambientes = [PRODUCAO, STAGING];
    dados.erroAmbientes = null;
    dados.passos = [PASSO_1, PASSO_8, PASSO_20];
    // Último backup há 60min: estoura o RPO de 15min da produção.
    dados.backups = [{ started_at: new Date(Date.now() - 60 * 60_000).toISOString() }];
    mockRpc.mockImplementation((fn: string) =>
      Promise.resolve({ data: fn === 'listar_auditoria' ? [] : 'audit-1', error: null })
    );
  });

  it('lista os ambientes com RTO/RPO e o selo de CI', async () => {
    renderPage();
    const producao = await screen.findByTestId('ambiente-production');
    expect(within(producao).getByText('Produção')).toBeInTheDocument();
    expect(within(producao).getByText('CI bloqueado')).toBeInTheDocument();
    expect(within(producao).getByText(/RTO 1h/)).toBeInTheDocument();
    expect(within(producao).getByText(/RPO 15min/)).toBeInTheDocument();

    const staging = screen.getByTestId('ambiente-staging');
    expect(within(staging).getByText('CI pode alterar')).toBeInTheDocument();
  });

  it('ambiente com RPO estourado aparece em alerta', async () => {
    renderPage();
    const producao = await screen.findByTestId('ambiente-production');
    const alerta = within(producao).getByRole('alert');
    expect(alerta).toHaveTextContent(/RPO estourado/);
    // staging tem RPO de 60min: 60min desde o backup não estoura.
    expect(within(screen.getByTestId('ambiente-staging')).queryByRole('alert')).toBeNull();
  });

  it('erro de leitura mostra estado de erro, não lista vazia', async () => {
    dados.erroAmbientes = { message: 'permission denied' };
    renderPage();
    expect(await screen.findByTestId('estado-erro-consulta')).toBeInTheDocument();
  });

  it('sem ambientes mostra estado de vazio', async () => {
    dados.ambientes = [];
    renderPage();
    expect(await screen.findByText('Nenhum ambiente cadastrado')).toBeInTheDocument();
  });

  it('runbook vazio mostra estado de vazio próprio', async () => {
    dados.passos = [];
    renderPage();
    expect(await screen.findByText('Runbook vazio')).toBeInTheDocument();
  });
});

describe('AmbientesDrPage — runbook e ensaio de DR', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    papel.isAdmin = false;
    dados.ambientes = [PRODUCAO, STAGING];
    dados.erroAmbientes = null;
    dados.passos = [PASSO_1, PASSO_8, PASSO_20];
    dados.backups = [{ started_at: new Date().toISOString() }];
    mockRpc.mockImplementation((fn: string) =>
      Promise.resolve({ data: fn === 'listar_auditoria' ? [] : 'audit-1', error: null })
    );
  });

  it('agrupa o runbook por fase, em ordem de execução', async () => {
    renderPage();
    expect(await screen.findByText(/Fase 1 — Restauração e validação de backup/)).toBeInTheDocument();
    expect(screen.getByText(/Fase 3 — Recuperação de desastre/)).toBeInTheDocument();
    // Fase 1 tem 1 obrigatório (o #1) e 1 opcional (o #8, destrutivo).
    expect(screen.getAllByText('0/1 obrigatórios').length).toBeGreaterThan(0);
  });

  it('fase com passo obrigatório pendente bloqueia a próxima', async () => {
    renderPage();
    await screen.findByText(/Fase 3 — Recuperação de desastre/);
    expect(screen.getAllByRole('status').some((e) => /Fase bloqueada/.test(e.textContent ?? ''))).toBe(true);

    await ligarEnsaio('staging');
    abrirPasso(20);
    expect(
      within(screen.getByTestId('passo-20')).getByRole('button', { name: 'Marcar como concluído' })
    ).toBeDisabled();
  });

  it('marca passo não destrutivo e registra quem marcou na trilha', async () => {
    renderPage();
    await screen.findByTestId('passo-1');
    await ligarEnsaio('staging');
    abrirPasso(1);
    fireEvent.click(within(screen.getByTestId('passo-1')).getByRole('button', { name: 'Marcar como concluído' }));

    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('registrar_auditoria', expect.any(Object)));
    const args = mockRpc.mock.calls.find((c) => c[0] === 'registrar_auditoria')![1] as Record<string, unknown>;
    expect(args.p_registro_id).toBe('p-1');
    expect(args.p_dados_novos).toMatchObject({ ambiente: 'staging', marcado_por_nome: 'Ana' });
  });

  it('passo destrutivo só é registrado depois de digitar o nome do ambiente', async () => {
    renderPage();
    await screen.findByTestId('passo-8');
    await ligarEnsaio('staging');
    abrirPasso(8);
    fireEvent.click(within(screen.getByTestId('passo-8')).getByRole('button', { name: 'Marcar como concluído' }));

    const confirmar = await screen.findByRole('button', { name: 'Registrar passo destrutivo' });
    expect(confirmar).toBeDisabled();
    expect(mockRpc).not.toHaveBeenCalledWith('registrar_auditoria', expect.anything());

    fireEvent.change(screen.getByLabelText(/Digite o nome do ambiente/), { target: { value: 'produção' } });
    expect(screen.getByRole('button', { name: 'Registrar passo destrutivo' })).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/Digite o nome do ambiente/), { target: { value: 'staging' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar passo destrutivo' }));

    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('registrar_auditoria', expect.any(Object)));
    const args = mockRpc.mock.calls.find((c) => c[0] === 'registrar_auditoria')![1] as Record<string, unknown>;
    expect(args.p_registro_id).toBe('p-8');
    expect(args.p_dados_novos).toMatchObject({ passo_destrutivo: true, comando_executado: false });
  });

  it('em produção, quem não é admin não marca passo destrutivo', async () => {
    renderPage();
    await screen.findByTestId('passo-8');
    await ligarEnsaio('production');
    const bloco = abrirPasso(8);

    expect(within(bloco).getByRole('button', { name: 'Marcar como concluído' })).toBeDisabled();
    expect(within(bloco).getByText(/só um administrador pode marcar/i)).toBeInTheDocument();
    expect(mockRpc).not.toHaveBeenCalledWith('registrar_auditoria', expect.anything());
  });

  it('a edição do runbook só aparece para papel admin', async () => {
    renderPage();
    await screen.findByTestId('passo-1');
    abrirPasso(1);
    expect(within(screen.getByTestId('passo-1')).queryByRole('button', { name: /Editar passo 1/ })).toBeNull();
  });

  it('admin edita o passo do runbook', async () => {
    papel.isAdmin = true;
    renderPage();
    await screen.findByTestId('passo-1');
    abrirPasso(1);
    fireEvent.click(within(screen.getByTestId('passo-1')).getByRole('button', { name: /Editar passo 1/ }));

    fireEvent.change(await screen.findByLabelText('Título'), { target: { value: 'Verificar WAL archiving' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(mockWrite).toHaveBeenCalledWith(
        'update',
        'dp_backup_runbook',
        expect.objectContaining({ step_title: 'Verificar WAL archiving' })
      )
    );
  });
});

describe('AmbientesDrPage — a tela registra, não executa', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    papel.isAdmin = true;
    dados.ambientes = [PRODUCAO, STAGING];
    dados.erroAmbientes = null;
    dados.passos = [PASSO_1, PASSO_8, PASSO_20];
    dados.backups = [{ started_at: new Date().toISOString() }];
    mockRpc.mockImplementation((fn: string) =>
      Promise.resolve({ data: fn === 'listar_auditoria' ? [] : 'audit-1', error: null })
    );
  });

  it('marcar um passo destrutivo não executa o comando: só grava a auditoria', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('fetch proibido no teste'));

    renderPage();
    await screen.findByTestId('passo-8');
    await ligarEnsaio('production');
    abrirPasso(8);

    // O comando aparece como texto para leitura humana — e nada mais.
    expect(within(screen.getByTestId('passo-8')).getByText(COMANDO_DESTRUTIVO)).toBeInTheDocument();

    fireEvent.click(within(screen.getByTestId('passo-8')).getByRole('button', { name: 'Marcar como concluído' }));
    fireEvent.change(await screen.findByLabelText(/Digite o nome do ambiente/), { target: { value: 'production' } });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar passo destrutivo' }));

    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('registrar_auditoria', expect.any(Object)));

    // 1. nenhuma escrita além da trilha: nada de insert/update/delete/upsert.
    expect(mockWrite).not.toHaveBeenCalled();
    // 2. só as duas RPCs de auditoria foram chamadas.
    expect(
      mockRpc.mock.calls
        .map((c) => c[0] as string)
        .every((fn) => ['listar_auditoria', 'registrar_auditoria'].includes(fn))
    ).toBe(true);
    // 3. o comando do passo nunca é enviado a lugar nenhum.
    expect(JSON.stringify(mockRpc.mock.calls)).not.toContain('docker');
    // 4. a tela não fez nenhuma requisição por fora do client.
    expect(fetchSpy).not.toHaveBeenCalled();

    const args = mockRpc.mock.calls.find((c) => c[0] === 'registrar_auditoria')![1] as Record<string, unknown>;
    expect(args.p_dados_novos).toMatchObject({ comando_executado: false, ambiente: 'production' });
    fetchSpy.mockRestore();
  });
});
