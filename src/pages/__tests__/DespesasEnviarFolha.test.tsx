import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  integrarFolha: vi.fn(),
  listarFolhas: vi.fn(),
  cancelarPropria: vi.fn(),
}));

vi.mock('@/hooks', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));

// O cadastro de quem está logado é o col-1.
vi.mock('@/hooks/useColaboradorVinculo', () => ({ useColaboradorVinculo: () => ({ colaboradorId: 'col-1' }) }));

vi.mock('@/services', () => ({
  colaboradorService: { list: vi.fn().mockResolvedValue([]) },
  folhaService: { list: mocks.listarFolhas },
}));

vi.mock('@/services/despesaService', () => ({
  STATUS_FOLHA_ACEITA_DESPESA: ['aberta', 'calculada'],
  despesaService: {
    listar: mocks.listar,
    integrarFolha: mocks.integrarFolha,
    cancelarPropria: mocks.cancelarPropria,
    getComprovanteUrl: vi.fn(),
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// O Radix não abre portal no jsdom deste setup: padrão do repo (FeriadosPage).
vi.mock('@/components/ui/dialog', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/components/ui/dialog');
  return {
    ...actual,
    DialogTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
    DialogContent: ({ children, ...rest }: { children?: ReactNode }) => (
      <div role="dialog" {...rest}>
        {children}
      </div>
    ),
    DialogPortal: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

// O Select do Radix depende de pointer events que o jsdom não entrega.
vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: ReactNode;
  }) => (
    <select value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: () => null,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: ReactNode }) => <>{children}</>,
  SelectItem: ({ children, value }: { children?: ReactNode; value?: string }) => (
    <option value={value}>{children}</option>
  ),
}));

import DespesasPage from '../DespesasPage';

const APROVADA = {
  id: 'dp-1',
  empresa_id: 'emp-1',
  colaborador_id: 'col-1',
  colaborador: { nome_completo: 'Ana Souza' },
  tipo: 'reembolso',
  categoria: 'transporte',
  descricao: 'Uber para cliente',
  valor: 92.3,
  data_despesa: '2026-12-01',
  status: 'aprovado',
  comprovante_url: null,
  folha_id: null,
};

const INTEGRADA = {
  ...APROVADA,
  id: 'dp-2',
  descricao: 'Almoço com cliente',
  status: 'integrado_folha',
  folha_id: 'fl-1',
};

const FOLHAS = [
  { id: 'fl-1', competencia: '2026-12', status: 'aberta' },
  { id: 'fl-2', competencia: '2026-11', status: 'fechada' },
];

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <DespesasPage />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('Enviar despesa aprovada para a folha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listar.mockResolvedValue([APROVADA]);
    mocks.listarFolhas.mockResolvedValue(FOLHAS);
    mocks.integrarFolha.mockResolvedValue({ id: 'dp-1', status: 'integrado_folha', folha_id: 'fl-1' });
  });

  it('oferece o envio para a folha em despesa aprovada', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: 'Enviar Uber para cliente para a folha' })).toBeInTheDocument();
  });

  it('não oferece o envio em despesa já integrada', async () => {
    mocks.listar.mockResolvedValue([INTEGRADA]);
    renderPage();
    await screen.findByText('Almoço com cliente');
    // O botão de confirmação do diálogo tem nome parecido: o que não pode
    // existir é a ação na linha da despesa já integrada.
    expect(screen.queryByRole('button', { name: /^Enviar Almoço com cliente/ })).not.toBeInTheDocument();
  });

  it('mostra a competência da folha na despesa já integrada', async () => {
    mocks.listar.mockResolvedValue([INTEGRADA]);
    renderPage();
    expect(await screen.findByText('2026-12')).toBeInTheDocument();
  });

  it('grava na folha escolhida', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Enviar Uber para cliente para a folha' }));
    const dialogo = await screen.findByTestId('enviar-folha');
    await user.selectOptions(within(dialogo).getByRole('combobox'), 'fl-1');
    await user.click(screen.getByRole('button', { name: 'Enviar para a folha' }));

    await waitFor(() => expect(mocks.integrarFolha).toHaveBeenCalledWith('dp-1', 'fl-1', 'emp-1'));
  });

  it('não lista folha fechada e bloqueia o envio sem escolha', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Enviar Uber para cliente para a folha' }));
    const select = within(await screen.findByTestId('enviar-folha')).getByRole('combobox');
    expect(select).not.toHaveTextContent('2026-11');
    expect(screen.getByRole('button', { name: 'Enviar para a folha' })).toBeDisabled();
    expect(mocks.integrarFolha).not.toHaveBeenCalled();
  });

  it('avisa quando não há folha aberta na empresa', async () => {
    const user = userEvent.setup();
    mocks.listarFolhas.mockResolvedValue([FOLHAS[1]]);
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Enviar Uber para cliente para a folha' }));
    expect(await screen.findByTestId('enviar-folha-sem-folha')).toHaveTextContent(/Nenhuma folha aberta/i);
    expect(screen.getByRole('button', { name: 'Enviar para a folha' })).toBeDisabled();
  });
});

describe('Cancelar a própria despesa pendente', () => {
  const botao = { name: 'Cancelar minha despesa Uber para cliente' };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listarFolhas.mockResolvedValue(FOLHAS);
    mocks.cancelarPropria.mockResolvedValue({ id: 'dp-1', status: 'cancelado' });
  });

  it('cancela depois de confirmar', async () => {
    mocks.listar.mockResolvedValue([{ ...APROVADA, status: 'pendente' }]);
    renderPage();
    await userEvent.click(await screen.findByRole('button', botao));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar despesa' }));
    await waitFor(() => expect(mocks.cancelarPropria).toHaveBeenCalledWith('dp-1'));
  });

  it.each([
    ['a de outra pessoa', { status: 'pendente', colaborador_id: 'col-2' }],
    ['a já aprovada', { status: 'aprovado' }],
  ])('não oferece para %s', async (_caso, mudanca) => {
    mocks.listar.mockResolvedValue([{ ...APROVADA, ...mudanca }]);
    renderPage();
    await screen.findByText('Uber para cliente');
    expect(screen.queryByRole('button', botao)).not.toBeInTheDocument();
  });
});
