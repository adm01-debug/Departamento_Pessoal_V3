import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/hooks/useColaboradorDetalhes', () => ({
  usePeriodosAquisitivos: vi.fn(),
}));

vi.mock('@/components/ui/spinner', () => ({
  Spinner: () => <div data-testid="spinner" />,
}));

import { usePeriodosAquisitivos } from '@/hooks/useColaboradorDetalhes';
import { AquisitivosTab } from '../colaborador-detalhes/AquisitivosTab';

const MOCK_PERIODOS = [
  {
    id: 'p1',
    data_inicio: '2023-01-01',
    data_fim: '2023-12-31',
    data_limite_concessao: '2024-12-31',
    dias_direito: 30,
    dias_descontados: 0,
    faltas_periodo: 0,
    status: 'vigente',
  },
  {
    id: 'p2',
    data_inicio: '2022-01-01',
    data_fim: '2022-12-31',
    data_limite_concessao: '2023-12-31',
    dias_direito: 15,
    dias_descontados: 5,
    faltas_periodo: 5,
    status: 'vencido',
  },
];

describe('AquisitivosTab', () => {
  it('shows spinner when loading', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: undefined, isLoading: true } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getByTestId('spinner')).toBeInTheDocument();
  });

  it('renders Períodos Aquisitivos de Férias title', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: [], isLoading: false } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getByText('Períodos Aquisitivos de Férias')).toBeInTheDocument();
  });

  it('shows empty state when no data', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: [], isLoading: false } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getByText('Nenhum período aquisitivo.')).toBeInTheDocument();
  });

  it('renders periodo aquisitivo dates', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: MOCK_PERIODOS, isLoading: false } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getAllByText(/01\/01\/2023 a 31\/12\/2023/).length).toBeGreaterThanOrEqual(1);
  });

  it('renders saldo in dias', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: MOCK_PERIODOS, isLoading: false } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getByText('30 dias')).toBeInTheDocument();
  });

  it('renders status badges', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: MOCK_PERIODOS, isLoading: false } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getByText('Vigente')).toBeInTheDocument();
    expect(screen.getByText('Vencido')).toBeInTheDocument();
  });

  it('renders faltas_periodo', () => {
    vi.mocked(usePeriodosAquisitivos).mockReturnValue({ data: MOCK_PERIODOS, isLoading: false } as never);
    render(<AquisitivosTab colaboradorId="col-1" />);
    expect(screen.getByText('5')).toBeInTheDocument();
  });
});
