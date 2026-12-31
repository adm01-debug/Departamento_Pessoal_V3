import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/services/desligamentoService', () => ({
  desligamentoService: { atualizar: vi.fn() },
}));

vi.mock('@/services/rescisaoService', () => ({
  rescisaoService: {
    calcularESalvar: vi.fn(),
    homologar: vi.fn(),
    obterVerbas: vi.fn().mockResolvedValue([]),
    proximaEtapaHomologacao: vi.fn().mockResolvedValue('rh'),
  },
  rotuloEtapaHomologacao: (etapa: string) =>
    ({ rh: 'RH', financeiro: 'Financeiro', juridico: 'Jurídico' })[etapa] ?? etapa,
}));

vi.mock('@/utils/rescisaoPDF', () => ({ gerarPDFRescisao: vi.fn() }));

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => ({
    data: queryKey[0] === 'decimo-terceiro-pago' ? null : [],
    isLoading: false,
  }),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: vi.fn(() => vi.fn()),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('@/utils/safeError', () => ({ safeErrorMessage: vi.fn((e: unknown, d: string) => d) }));

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SheetContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SheetHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SheetTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children?: ReactNode }) => <div role="tablist">{children}</div>,
  TabsTrigger: ({ children }: { children?: ReactNode }) => <button>{children}</button>,
  TabsContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: ReactNode }) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr />,
}));

vi.mock('@/components/ui/button', () => ({
  buttonVariants: () => '',
  Button: ({ children, onClick, disabled }: { children?: ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}));

vi.mock('../desligamentos/DesligamentoStatusBadge', () => ({
  StatusBadge: ({ status }: { status?: string }) => <span data-testid="status-badge">{status}</span>,
  TipoBadge: ({ tipo }: { children?: ReactNode; tipo?: string }) => <span data-testid="tipo-badge">{tipo}</span>,
}));

vi.mock('../desligamentos/DesligamentoChecklist', () => ({
  DesligamentoChecklist: () => <div data-testid="checklist" />,
}));

import { DesligamentoDetailSheet } from '../desligamentos/DesligamentoDetailSheet';
import type { DesligamentoComColaborador } from '@/services/desligamentoService';

const MOCK_DESL = {
  id: 'd-001',
  empresa_id: 'emp-001',
  status: 'pendente',
  tipo: 'sem_justa_causa',
  etapa: 'comunicacao',
  colaborador: { nome_completo: 'Pedro Souza', data_admissao: '2020-01-15' },
  data_desligamento: '2026-07-24',
  data_aviso_previo: null,
  salario_base: 5000,
  motivo: null,
  saldo_salario: 1500,
  decimo_terceiro: 800,
  ferias_proporcionais: 600,
  ferias_vencidas: 0,
  terco_constitucional: 200,
  aviso_previo: 0,
  total_proventos: 3100,
  total_descontos: 200,
  liquido: 2900,
} as unknown as DesligamentoComColaborador & { detalhes_calculo?: { inss?: number; irrf?: number } | null };

describe('DesligamentoDetailSheet', () => {
  it('returns null when desligamento is null', () => {
    const { container } = render(<DesligamentoDetailSheet desligamento={null} open={true} onClose={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders colaborador name', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getAllByText('Pedro Souza').length).toBeGreaterThanOrEqual(1);
  });

  it('renders StatusBadge', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getByTestId('status-badge')).toBeInTheDocument();
  });

  it('renders TipoBadge', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getByTestId('tipo-badge')).toBeInTheDocument();
  });

  it('renders Detalhes tab', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getByText('Detalhes')).toBeInTheDocument();
  });

  it('renders Checklist tab', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getByText('Checklist')).toBeInTheDocument();
  });

  it('renders Rescisão tab', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getByText('Rescisão')).toBeInTheDocument();
  });

  it('mostra o cartao de andamento do processo quando ha etapa', () => {
    render(<DesligamentoDetailSheet desligamento={MOCK_DESL} open={true} onClose={vi.fn()} />);
    expect(screen.getByText('Andamento do processo')).toBeInTheDocument();
  });
});
