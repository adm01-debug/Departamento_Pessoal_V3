import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toast } from 'sonner';
import BeneficiosPage from '@/pages/BeneficiosPage';
import { beneficioService } from '@/services';

type BeneficioFake = {
  id: string;
  nome: string;
  tipo: string;
  valor: number;
  ativo: boolean;
  beneficios_colaboradores: { count: number }[];
};

let lista: BeneficioFake[] = [];

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/beneficios/BeneficiosDashboard', () => ({ BeneficiosDashboard: () => null }));
vi.mock('@/components/beneficios/BeneficioHistorico', () => ({ BeneficioHistorico: () => null }));
vi.mock('@/components/beneficios/AdesoesBeneficioDialog', () => ({
  AdesoesBeneficioDialog: ({ beneficio, open }: { beneficio: { nome: string } | null; open: boolean }) =>
    open ? <div data-testid="adesoes-dialog">{beneficio?.nome}</div> : null,
}));
vi.mock('@/services', () => ({
  beneficioService: {
    listComAdesao: vi.fn(),
    excluir: vi.fn(async () => undefined),
    atualizar: vi.fn(async () => ({ id: 'ben-1', ativo: false })),
  },
}));

function renderPage() {
  vi.mocked(beneficioService.listComAdesao).mockResolvedValue(lista as never);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <BeneficiosPage />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

async function abrirGestao(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('tab', { name: /gestão de planos/i }));
}

describe('BeneficiosPage — remover plano', () => {
  beforeEach(() => {
    vi.mocked(beneficioService.excluir).mockClear();
    vi.mocked(beneficioService.atualizar).mockClear();
    vi.mocked(beneficioService.excluir).mockResolvedValue(undefined);
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
    lista = [];
  });

  it('exclui o benefício sem nenhuma adesão, pela empresa atual', async () => {
    lista = [
      { id: 'ben-1', nome: 'Vale Cultura', tipo: 'outros', valor: 50, ativo: true, beneficios_colaboradores: [] },
    ];
    const user = userEvent.setup();
    renderPage();
    await abrirGestao(user);

    await user.click(await screen.findByTestId('acao-remover-ben-1'));
    expect(await screen.findByText(/Excluir Vale Cultura\?/i)).toBeInTheDocument();
    expect(screen.getByText(/RH pode restaurar em Registros excluídos/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(beneficioService.excluir).toHaveBeenCalledWith('ben-1', 'emp-1'));
    expect(beneficioService.atualizar).not.toHaveBeenCalled();
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });

  it('com adesões, inativa em vez de excluir e diz quantos colaboradores recebem', async () => {
    lista = [
      {
        id: 'ben-2',
        nome: 'Vale Alimentação',
        tipo: 'alimentacao',
        valor: 600,
        ativo: true,
        beneficios_colaboradores: [{ count: 74 }],
      },
    ];
    const user = userEvent.setup();
    renderPage();
    await abrirGestao(user);

    await user.click(await screen.findByTestId('acao-remover-ben-2'));
    expect(await screen.findByText(/Inativar Vale Alimentação\?/i)).toBeInTheDocument();
    expect(screen.getByText(/74 colaborador\(es\) recebem este benefício/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Inativar' }));
    await waitFor(() => expect(beneficioService.atualizar).toHaveBeenCalledWith('ben-2', { ativo: false }, 'emp-1'));
    expect(beneficioService.excluir).not.toHaveBeenCalled();
  });

  it('abre as adesões do plano pela linha', async () => {
    lista = [
      {
        id: 'ben-4',
        nome: 'Plano de Saúde',
        tipo: 'saude',
        valor: 350,
        ativo: true,
        beneficios_colaboradores: [{ count: 74 }],
      },
    ];
    const user = userEvent.setup();
    renderPage();
    await abrirGestao(user);

    expect(screen.queryByTestId('adesoes-dialog')).not.toBeInTheDocument();
    await user.click(await screen.findByLabelText('Adesões de Plano de Saúde'));
    expect(await screen.findByTestId('adesoes-dialog')).toHaveTextContent('Plano de Saúde');
  });

  it('não oferece ação para benefício já inativo que ainda tem adesões', async () => {
    lista = [
      {
        id: 'ben-3',
        nome: 'Plano Odontológico',
        tipo: 'saude',
        valor: 80,
        ativo: false,
        beneficios_colaboradores: [{ count: 3 }],
      },
    ];
    const user = userEvent.setup();
    renderPage();
    await abrirGestao(user);

    expect(await screen.findByText('Plano Odontológico')).toBeInTheDocument();
    expect(screen.queryByTestId('acao-remover-ben-3')).not.toBeInTheDocument();
  });

  it('falha na exclusão aparece como erro, não como sucesso', async () => {
    lista = [{ id: 'ben-4', nome: 'Gympass', tipo: 'outros', valor: 120, ativo: true, beneficios_colaboradores: [] }];
    vi.mocked(beneficioService.excluir).mockRejectedValue(new Error('permissão negada'));
    const user = userEvent.setup();
    renderPage();
    await abrirGestao(user);

    await user.click(await screen.findByTestId('acao-remover-ben-4'));
    await user.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(toast.success).not.toHaveBeenCalled();
  });
});
