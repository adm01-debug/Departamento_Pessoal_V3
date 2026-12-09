import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
  obterSignedUrl: vi.fn(),
  gerarPDF: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/hooks', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
  useAuth: () => ({ user: { id: 'u-1' }, isRH: true, isAdmin: true, roles: ['rh'] }),
}));

vi.mock('@/services', () => ({
  medidasDisciplinaresService: {
    listar: mocks.listar,
    obterSignedUrl: mocks.obterSignedUrl,
    gerarPDF: mocks.gerarPDF,
    criar: vi.fn(),
    atualizar: vi.fn(),
    excluir: vi.fn(),
  },
  colaboradorService: { list: vi.fn().mockResolvedValue([]) },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: mocks.toastError } }));

// A página só é montada aqui para provar a ligação da tabela com o serviço:
// os painéis irmãos (KPIs, timeline, kanban, diálogos) ficam fora.
vi.mock('@/components/medidas-disciplinares', async () => {
  const tabela = await vi.importActual<Record<string, unknown>>('@/components/medidas-disciplinares/MedidasTable');
  const constantes = await vi.importActual<Record<string, unknown>>(
    '@/components/medidas-disciplinares/medidaFormConstants'
  );
  return {
    MedidasTable: tabela.MedidasTable,
    initialForm: constantes.initialForm,
    tipoLabels: { advertencia_escrita: 'Adv. Escrita' },
    MedidasKPIs: () => null,
    MedidasTimeline: () => null,
    MedidasGravityScale: () => null,
    MedidasKanban: () => null,
    MedidaContestacaoDialog: () => null,
    GerarLinkCienciaDialog: () => null,
    MedidaEditarDialog: () => null,
    MedidaIntegracoesDialog: () => null,
    MedidaFormFields: () => null,
  };
});

// Mesmo conjunto de stubs de UI da suíte de MedidasTable: o Radix (tooltip,
// tabela) não é o objeto deste teste e não monta bem no jsdom.
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children?: ReactNode }) => <button type="button">{children}</button>,
  TabsContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));
vi.mock('@/components/ui/data-table-toolbar', () => ({ DataTableToolbar: () => null }));
vi.mock('@/components/ui/module-skeleton', () => ({ TableSkeleton: () => null }));

vi.mock('@/components/ui/tooltip', () => ({
  Tooltip: ({ children }: { children?: ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TooltipProvider: ({ children }: { children?: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/ui/button', () => ({
  buttonVariants: () => '',
  Button: ({
    children,
    onClick,
    disabled,
    ...rest
  }: {
    children?: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    [key: string]: unknown;
  }) => (
    <button onClick={onClick} disabled={disabled} {...rest}>
      {children}
    </button>
  ),
}));

vi.mock('framer-motion', () => ({
  motion: {
    tr: ({ children }: { children?: ReactNode }) => <tr>{children}</tr>,
    div: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useReducedMotion: () => true,
}));

import MedidasDisciplinaresPage from '../MedidasDisciplinaresPage';

const MEDIDA_COM_PDF = {
  id: 'm1',
  empresa_id: 'emp-1',
  colaborador_id: 'col-1',
  colaborador: { nome_completo: 'Carlos Oliveira' },
  numero_sequencial: 1,
  tipo: 'advertencia_escrita',
  data_ocorrencia: '2026-07-01',
  descricao: 'Atraso recorrente',
  status_workflow: 'aplicada',
  pdf_url: 'emp-1/m1/documento-a.html',
  pdf_gerado_em: '2026-07-02T10:00:00Z',
  colaborador_ciente: false,
  recusa_assinatura: false,
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={qc}>
        <MedidasDisciplinaresPage />
      </QueryClientProvider>
    </MemoryRouter>
  );
}

describe('Reabrir o documento da medida disciplinar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listar.mockResolvedValue([MEDIDA_COM_PDF]);
    vi.stubGlobal('open', vi.fn());
  });

  it('assina o caminho do storage e abre em nova aba', async () => {
    mocks.obterSignedUrl.mockResolvedValue('https://storage.example/doc?token=x');
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Abrir documento gerado' }));

    await waitFor(() => expect(mocks.obterSignedUrl).toHaveBeenCalledWith('emp-1/m1/documento-a.html'));
    expect(window.open).toHaveBeenCalledWith('https://storage.example/doc?token=x', '_blank', 'noopener,noreferrer');
    expect(mocks.gerarPDF).not.toHaveBeenCalled();
  });

  it('avisa quando o storage recusa a assinatura', async () => {
    mocks.obterSignedUrl.mockRejectedValue(new Error('Object not found'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Abrir documento gerado' }));

    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    expect(window.open).not.toHaveBeenCalled();
  });
});
