import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import UsuariosPage from '@/pages/UsuariosPage';

const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  convidar: vi.fn(),
  desativar: vi.fn(),
  listarBloqueios: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: mocks.rpc, from: mocks.from },
}));

vi.mock('@/contexts/EmpresaContext', () => ({
  useEmpresa: () => ({ empresaAtualId: '11111111-1111-1111-1111-111111111111' }),
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: {
    convidarUsuario: mocks.convidar,
    desativarUsuario: mocks.desativar,
    listarBloqueiosLogin: mocks.listarBloqueios,
  },
}));

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

vi.mock('@/components/PageTitle', () => ({
  PageTitle: ({ title, actions }: { title: string; actions?: React.ReactNode }) => (
    <header>
      <h1>{title}</h1>
      {actions}
    </header>
  ),
}));

const renderPage = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <UsuariosPage />
      </QueryClientProvider>
    </MemoryRouter>
  );
};

const PERFIS = [
  { id: 'u1', user_id: 'u1', nome: 'Ana Souza', telefone: '11999990000', role_display: 'RH' },
  { id: 'u2', user_id: 'u2', nome: 'Bruno Lima', telefone: null, role_display: 'Gestor' },
  { id: 'u3', user_id: 'u3', nome: 'Carla Outra Empresa', telefone: null, role_display: 'RH' },
];

// E069: a listagem já filtra por empresa dentro da RPC admin_list_profiles
// (p_empresa_id) — o mock devolve só os perfis da empresa ativa.
const PERFIS_EMPRESA = PERFIS.filter((p) => p.user_id !== 'u3');

function mockPerfis(data: typeof PERFIS = PERFIS_EMPRESA, error: { message: string } | null = null) {
  mocks.rpc.mockResolvedValue({ data, error });
}

describe('UsuariosPage — convite e desativação', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPerfis();
    mocks.convidar.mockResolvedValue({ user_id: 'u3' });
    mocks.desativar.mockResolvedValue({ user_id: 'u2', bloqueado: true, papeis_removidos: ['gestor'] });
    mocks.listarBloqueios.mockResolvedValue({ bloqueios: [] });
  });

  it('lista os usuários da empresa atual via admin_list_profiles(p_empresa_id)', async () => {
    renderPage();
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('Bruno Lima')).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith('admin_list_profiles', {
      p_empresa_id: '11111111-1111-1111-1111-111111111111',
    });
  });

  it('mostra só os usuários vinculados à empresa atual (sem ler user_empresas no front)', async () => {
    renderPage();
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.queryByText('Carla Outra Empresa')).toBeNull();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('lista vazia quando ninguém está vinculado à empresa atual', async () => {
    mockPerfis([]);
    renderPage();
    expect(await screen.findByText(/Nenhum usuário/i)).toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).toBeNull();
  });

  it('mostra erro (e não a lista inteira) quando a RPC falha', async () => {
    mockPerfis(PERFIS, { message: 'permission denied for function admin_list_profiles' });
    renderPage();
    expect(await screen.findByTestId('usuarios-erro')).toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).toBeNull();
  });

  it('só deixa enviar o convite com e-mail válido', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /Convidar usuário/i }));

    const enviar = screen.getByRole('button', { name: /Enviar convite/i });
    expect(enviar).toBeDisabled();

    await userEvent.type(screen.getByLabelText('E-mail'), 'sem-arroba');
    expect(enviar).toBeDisabled();

    await userEvent.clear(screen.getByLabelText('E-mail'));
    await userEvent.type(screen.getByLabelText('E-mail'), 'novo@empresa.com.br');
    expect(enviar).toBeEnabled();
  });

  it('convida com a empresa atual e o perfil escolhido', async () => {
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /Convidar usuário/i }));
    await userEvent.type(screen.getByLabelText('E-mail'), 'novo@empresa.com.br');

    await userEvent.click(screen.getByRole('button', { name: /Enviar convite/i }));

    await waitFor(() =>
      expect(mocks.convidar).toHaveBeenCalledWith({
        email: 'novo@empresa.com.br',
        empresaId: '11111111-1111-1111-1111-111111111111',
        role: 'gestor',
      })
    );
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('Convite enviado'));
  });

  it('mostra o erro do servidor quando o convite falha', async () => {
    mocks.convidar.mockRejectedValueOnce(new Error('Este e-mail já tem conta'));
    renderPage();
    await userEvent.click(screen.getByRole('button', { name: /Convidar usuário/i }));
    await userEvent.type(screen.getByLabelText('E-mail'), 'existe@empresa.com.br');
    await userEvent.click(screen.getByRole('button', { name: /Enviar convite/i }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastError.mock.calls[0][0]).toContain('já tem conta');
  });

  it('nada é desativado antes da confirmação', async () => {
    renderPage();
    await screen.findByText('Bruno Lima');
    await userEvent.click(screen.getByRole('button', { name: /Desativar acesso de Bruno Lima/i }));

    expect(await screen.findByText(/não conseguirá mais entrar no sistema/i)).toBeInTheDocument();
    expect(mocks.desativar).not.toHaveBeenCalled();
  });

  it('desativa o acesso depois da confirmação', async () => {
    renderPage();
    await screen.findByText('Bruno Lima');
    await userEvent.click(screen.getByRole('button', { name: /Desativar acesso de Bruno Lima/i }));
    await userEvent.click(screen.getByRole('button', { name: /^Desativar acesso$/i }));

    await waitFor(() => expect(mocks.desativar).toHaveBeenCalledWith({ userId: 'u2' }));
    await waitFor(() => expect(mocks.toastSuccess).toHaveBeenCalledWith('Acesso desativado'));
  });
});

describe('UsuariosPage — contas travadas por erro de senha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPerfis();
    mocks.listarBloqueios.mockResolvedValue({
      bloqueios: [
        {
          id: 'b1',
          identifier: 'ana@empresa.com',
          identifier_type: 'email',
          attempts: 6,
          is_locked: true,
          lockout_until: new Date(Date.now() + 600000).toISOString(),
          last_attempt: new Date(Date.now() - 600000).toISOString(),
        },
      ],
    });
  });

  it('mostra a seção de bloqueios na própria tela de usuários', async () => {
    renderPage();
    expect(await screen.findByTestId('bloqueios-login')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Liberar ana@empresa.com' })).toBeInTheDocument();
  });
});
