import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useInView: () => true,
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), promise: vi.fn() },
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(() => ({ data: null, isLoading: false })),
  useMutation: vi.fn(() => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false })),
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
}));

vi.mock('react-router-dom', () => ({
  useNavigate: vi.fn(() => vi.fn()),
  // E133: os cartões viraram links de verdade; aqui basta o <a>.
  Link: ({ to, children, ...resto }: { to: string; children?: React.ReactNode }) => (
    <a href={to} {...resto}>
      {children}
    </a>
  ),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      update: vi.fn().mockReturnThis(),
    })),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn(),
    })),
    removeChannel: vi.fn(),
  },
}));

vi.mock('@/hooks/useNotificacoes', () => ({
  useNotificacoes: vi.fn(() => ({
    notificacoes: [],
    marcarComoLida: vi.fn(),
    marcarTodasComoLidas: vi.fn(),
  })),
}));

vi.mock('@/hooks/usePendencias', () => ({
  usePendencias: vi.fn(() => ({
    data: [],
    isLoading: false,
    updateStatus: { mutate: vi.fn(), mutateAsync: vi.fn() },
  })),
}));

vi.mock('@/hooks/usePontoMelhorado', () => ({
  usePontoMelhorado: vi.fn(() => ({
    solicitacoes: [],
    isLoading: false,
    responderSolicitacao: { mutate: vi.fn(), mutateAsync: vi.fn() },
  })),
}));

vi.mock('@/hooks/useRealTimeSubscription', () => ({
  useRealTimeSubscription: vi.fn(),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: vi.fn(() => ({ empresaAtual: null })),
}));

vi.mock('@/services/tabelasComplementaresService', () => ({
  viewsService: { listar: vi.fn() },
}));

vi.mock('@/services/exportService', () => ({
  exportPortaria671PDF: vi.fn(),
  exportPontoCSV: vi.fn(),
}));

vi.mock('@/components/dashboard/analytics/widgets', () => ({
  MotionCard: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => (
    <div {...props}>{children}</div>
  ),
  donutColors: ['#000'],
  IndicatorRow: ({ label, value }: { children?: ReactNode; label?: string; value?: string }) => (
    <div>
      {label}: {value}
    </div>
  ),
  QuickStat: ({ label, value }: { children?: ReactNode; label?: string; value?: string }) => (
    <div>
      {label}: {value}
    </div>
  ),
  PendenciaItem: ({ pendencia }: { pendencia: { titulo?: string } }) => <div>{pendencia.titulo}</div>,
  AlertasRHWidget: () => <div data-testid="alertas-rh" />,
  CadastroIncompletoWidget: () => <div data-testid="cadastro-incompleto" />,
  ESocialMonitorWidget: () => <div data-testid="esocial-monitor">Monitor eSocial</div>,
}));

// Mesmo padrão dos widgets acima: o filho é mockado para o teste focar no
// AnalyticsSection. O real importa `useAuth` -> AuthContext -> queryClient, que
// este arquivo mocka só parcialmente.
vi.mock('@/components/dashboard/analytics/AlertasPreditivosWidget', () => ({
  AlertasPreditivosWidget: () => <div data-testid="alertas-preditivos" />,
}));

vi.mock('@/components/dashboard/MiniSparkline', () => ({
  MiniSparkline: () => <div data-testid="mini-sparkline" />,
}));

vi.mock('@/components/dashboard/AnimatedNumber', () => ({
  AnimatedNumber: ({ value }: { value?: string }) => <span>{value}</span>,
}));

vi.mock('@/components/dashboard/BarChartWidget', () => ({
  BarChartWidget: () => <div data-testid="bar-chart" />,
}));

vi.mock('@/components/dashboard/DonutChart', () => ({
  DonutChart: () => <div data-testid="donut-chart" />,
}));

vi.mock('@/components/ui/module-skeleton', () => ({
  CardSkeleton: ({ className }: { className?: string }) => <div data-testid="card-skeleton" className={className} />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children?: ReactNode; open?: boolean }) =>
    open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children?: ReactNode }) => children,
  DropdownMenuContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children }: { children?: ReactNode }) => <div role="menuitem">{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsList: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children?: ReactNode }) => <button>{children}</button>,
  TabsContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: () => <input type="checkbox" />,
}));

import { AnalyticsSection } from '../dashboard/AnalyticsSection';

const MOCK_STATS = {
  headcount: 42,
  admissoesMes: 3,
  demissoesMes: 1,
  turnover: 5.2,
  absenteismo: 2.1,
  departamentos: [{ nome: 'TI', count: 10 }],
  passivoTotal: 15000,
};

const DEFAULT_PROPS = {
  stats: MOCK_STATS,
  pendencias: [],
  isLoadingStats: false,
  isLoadingPendencias: false,
  isEmptySystem: false,
  empresaId: 'emp-1',
};

describe('AnalyticsSection', () => {
  it('renders Workflows quick access card', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Workflows')).toBeInTheDocument();
  });

  it('renders BI e Metas quick access card', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('BI e Metas')).toBeInTheDocument();
  });

  it('renders Auditoria quick access card', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Auditoria')).toBeInTheDocument();
  });

  it('renders IA Insights quick access card', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('IA Insights')).toBeInTheDocument();
  });

  it('renders Evolução Headcount card title', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Evolução Headcount')).toBeInTheDocument();
  });

  it('renders Notificações card', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Notificações')).toBeInTheDocument();
  });

  it('renders Sem notificações empty state', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Sem notificações')).toBeInTheDocument();
  });

  it('renders Tudo em dia when pendencias empty', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} pendencias={[]} />);
    expect(screen.getByText('Tudo em dia!')).toBeInTheDocument();
  });

  // Os dois widgets já eram mockados neste arquivo (linhas 92-93) e nunca
  // tinham sido afirmados: estavam definidos em `analytics/widgets.tsx`,
  // re-exportados aqui, e NENHUM arquivo do `src` os renderizava — as views
  // `vw_alertas_rh` (47 linhas em produção, todas de Art. 145) e
  // `vw_cadastro_incompleto` (15) eram consultadas por componentes que nunca
  // montavam. Estes dois casos impedem que isso volte a acontecer.
  it('renderiza o card de Alertas de RH com o widget dentro', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Alertas de RH')).toBeInTheDocument();
    expect(screen.getByTestId('alertas-rh')).toBeInTheDocument();
  });

  it('renderiza o card de Cadastros incompletos com o widget dentro', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Cadastros incompletos')).toBeInTheDocument();
    expect(screen.getByTestId('cadastro-incompleto')).toBeInTheDocument();
  });

  // A edge `alertas-preditivos` estava publicada em produção sem nenhuma porta
  // de entrada: nenhum arquivo do `src` a invocava. Este caso trava a ligação.
  it('renderiza o card de Riscos previstos com o widget dentro', () => {
    render(<AnalyticsSection {...DEFAULT_PROPS} />);
    expect(screen.getByText('Riscos previstos')).toBeInTheDocument();
    expect(screen.getByTestId('alertas-preditivos')).toBeInTheDocument();
  });
});
