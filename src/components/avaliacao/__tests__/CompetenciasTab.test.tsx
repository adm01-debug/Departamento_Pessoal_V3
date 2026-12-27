import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CompetenciasTab } from '@/components/avaliacao/CompetenciasTab';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  criar: vi.fn(),
  arquivar: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  papel: 'gestor',
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAdmin: mocks.papel === 'admin', hasRole: (p: string) => p === mocks.papel }),
}));

vi.mock('@/services/avaliacaoService', () => ({
  avaliacaoService: {
    listarCompetencias: mocks.listar,
    criarCompetencia: mocks.criar,
    arquivarCompetencia: mocks.arquivar,
  },
}));

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError },
}));

const EMPRESA = '11111111-1111-1111-1111-111111111111';

const COMUNICACAO = {
  id: 'c1',
  nome: 'Comunicação com o cliente',
  descricao: 'Responde no mesmo dia.',
  categoria: 'Comportamental',
  nivel_esperado: 4,
  ativo: true,
};

const renderTab = (empresaId: string | undefined) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <CompetenciasTab empresaId={empresaId} />
    </QueryClientProvider>
  );
};

describe('CompetenciasTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.papel = 'gestor';
    mocks.listar.mockResolvedValue([COMUNICACAO]);
    mocks.criar.mockResolvedValue({ id: 'c2' });
    mocks.arquivar.mockResolvedValue(undefined);
  });

  it('quem não gere pessoas consulta, sem cadastrar nem arquivar', async () => {
    mocks.papel = 'user';
    renderTab(EMPRESA);
    expect(await screen.findByText('Comunicação com o cliente')).toBeInTheDocument();
    expect(screen.queryByTestId('competencia-nova')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Arquivar/ })).not.toBeInTheDocument();
  });

  it('lista as competências da empresa com nível e categoria', async () => {
    renderTab(EMPRESA);
    expect(await screen.findByText('Comunicação com o cliente')).toBeInTheDocument();
    expect(screen.getByText('Comportamental')).toBeInTheDocument();
    expect(screen.getByText('4 — Avançado')).toBeInTheDocument();
    await waitFor(() => expect(mocks.listar).toHaveBeenCalledWith(EMPRESA));
  });

  it('cadastra com o payload que o banco espera', async () => {
    const user = userEvent.setup();
    renderTab(EMPRESA);
    await user.click(await screen.findByTestId('competencia-nova'));
    await user.type(screen.getByLabelText('Nome'), 'Zelo com prazo');
    await user.type(screen.getByLabelText('Categoria (opcional)'), 'Técnica');
    await user.click(screen.getByRole('button', { name: 'Cadastrar' }));

    await waitFor(() =>
      expect(mocks.criar).toHaveBeenCalledWith({
        empresa_id: EMPRESA,
        nome: 'Zelo com prazo',
        categoria: 'Técnica',
        // Campos vazios viram null, não string vazia: a coluna é anulável e
        // '' apareceria como categoria/descrição de verdade na tela.
        descricao: null,
        nivel_esperado: 3,
        ativo: true,
      })
    );
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Competência cadastrada');
  });

  it('não deixa cadastrar sem nome', async () => {
    const user = userEvent.setup();
    renderTab(EMPRESA);
    await user.click(await screen.findByTestId('competencia-nova'));
    expect(screen.getByRole('button', { name: 'Cadastrar' })).toBeDisabled();
  });

  it('arquiva depois de escrever o motivo', async () => {
    const user = userEvent.setup();
    renderTab(EMPRESA);
    await user.click(await screen.findByRole('button', { name: 'Arquivar Comunicação com o cliente' }));
    expect(screen.getByRole('button', { name: 'Arquivar' })).toBeDisabled();
    await user.type(screen.getByLabelText('Motivo'), 'repetida no catálogo');
    await user.click(screen.getByRole('button', { name: 'Arquivar' }));
    await waitFor(() => expect(mocks.arquivar).toHaveBeenCalledWith('c1', EMPRESA, 'repetida no catálogo'));
  });

  it('não arquiva se a confirmação for cancelada', async () => {
    const user = userEvent.setup();
    renderTab(EMPRESA);
    await user.click(await screen.findByRole('button', { name: 'Arquivar Comunicação com o cliente' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(mocks.arquivar).not.toHaveBeenCalled();
  });

  it('avisa por toast quando o banco recusa', async () => {
    mocks.arquivar.mockRejectedValue(new Error('Registro não encontrado ou sem permissão para arquivar'));
    const user = userEvent.setup();
    renderTab(EMPRESA);
    await user.click(await screen.findByRole('button', { name: 'Arquivar Comunicação com o cliente' }));
    expect(screen.getByRole('button', { name: 'Arquivar' })).toBeDisabled();
    await user.type(screen.getByLabelText('Motivo'), 'repetida no catálogo');
    await user.click(screen.getByRole('button', { name: 'Arquivar' }));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('mostra vazio e estado de erro', async () => {
    mocks.listar.mockResolvedValue([]);
    const { unmount } = renderTab(EMPRESA);
    expect(await screen.findByText(/Nenhuma competência cadastrada/)).toBeInTheDocument();
    unmount();

    mocks.listar.mockRejectedValue(new Error('rls'));
    renderTab(EMPRESA);
    expect(await screen.findByTestId('competencias-erro')).toBeInTheDocument();
  });

  it('sem empresa ativa não consulta o banco', async () => {
    renderTab(undefined);
    expect(await screen.findByText('Sem empresa ativa para buscar as competências.')).toBeInTheDocument();
    expect(mocks.listar).not.toHaveBeenCalled();
  });
});
