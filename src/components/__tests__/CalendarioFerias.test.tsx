import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { format, startOfMonth, addDays } from 'date-fns';

vi.mock('@/hooks/useFeriasCursor', () => ({
  useFeriasCursor: vi.fn(() => ({
    data: [],
    isLoading: false,
    error: null,
    hasMore: false,
    isLoadingMore: false,
    loadMore: vi.fn(),
    reset: vi.fn(),
    cursors: [],
  })),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children?: ReactNode; open?: boolean }) =>
    open ? <div role="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/status-badge', () => ({
  StatusBadge: ({ status }: { status?: string }) => <span data-testid="status-badge">{status}</span>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr />,
}));

import { useFeriasCursor } from '@/hooks/useFeriasCursor';
import { CalendarioFerias } from '../ferias/CalendarioFerias';

// Datas geradas dinamicamente dentro do mês corrente: o componente filtra
// férias pelo mês exibido (isWithinInterval), então datas fixas (ex.: julho/2026)
// seriam excluídas quando o mês corrente fosse outro.
const MOCK_FERIAS = [
  {
    id: 'f1',
    data_inicio: format(addDays(startOfMonth(new Date()), 1), 'yyyy-MM-dd'),
    data_fim: format(addDays(startOfMonth(new Date()), 10), 'yyyy-MM-dd'),
    status: 'aprovada',
    dias_ferias: 30,
    abono_pecuniario: false,
    adiantamento_13: false,
    colaborador: { nome_completo: 'João Silva', cargo: { nome: 'Analista' } },
  },
  {
    id: 'f2',
    data_inicio: format(addDays(startOfMonth(new Date()), 12), 'yyyy-MM-dd'),
    data_fim: format(addDays(startOfMonth(new Date()), 20), 'yyyy-MM-dd'),
    status: 'pendente',
    dias_ferias: 10,
    abono_pecuniario: true,
    adiantamento_13: false,
    colaborador: { nome_completo: 'Maria Souza', cargo: null },
  },
];

// RELÓGIO FIXO: o rótulo do mês exibido vem de "hoje" (imens) e o mock da
// lista é gerado no mês corrente — sem fixar o relógio o teste passava em
// dez/2026 e falhava a partir de jan/2027 (o rótulo deixava de conter 2026).
const HOJE_FIXO = new Date('2026-12-15T12:00:00');

describe('CalendarioFerias', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(HOJE_FIXO);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders Calendário de Férias title', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: [], hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.getByText('Calendário de Férias')).toBeInTheDocument();
  });

  it('renders month navigation buttons', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: [], hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.getByLabelText('Mês anterior')).toBeInTheDocument();
    expect(screen.getByLabelText('Próximo mês')).toBeInTheDocument();
  });

  it('shows empty state message when no ferias this month', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: [], hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.getByText('Nenhuma férias programada para este mês.')).toBeInTheDocument();
  });

  it('renders colaborador names from ferias data', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: MOCK_FERIAS, hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.getByText('João Silva')).toBeInTheDocument();
    expect(screen.getByText('Maria Souza')).toBeInTheDocument();
  });

  it('renders status badges for ferias', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: MOCK_FERIAS, hasMore: false } as never);
    render(<CalendarioFerias />);
    const badges = screen.getAllByTestId('status-badge');
    expect(badges.length).toBeGreaterThanOrEqual(2);
  });

  it('renders dias count for each ferias entry', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: MOCK_FERIAS, hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.getByText(/30 dias/)).toBeInTheDocument();
    expect(screen.getByText(/10 dias/)).toBeInTheDocument();
  });

  it('carrega mais p?ginas enquanto o keyset disser que h? mais', () => {
    const loadMore = vi.fn();
    vi.mocked(useFeriasCursor).mockReturnValue({
      data: MOCK_FERIAS,
      hasMore: true,
      isLoadingMore: false,
      loadMore,
    } as never);
    render(<CalendarioFerias />);
    fireEvent.click(screen.getByRole('button', { name: /Carregar mais/ }));
    expect(loadMore).toHaveBeenCalledTimes(1);
  });

  it('n?o oferece carregar mais quando a agenda terminou', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: MOCK_FERIAS, hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.queryByRole('button', { name: /Carregar mais per?odos/ })).toBeNull();
  });

  it('mostra erro quando a agenda n?o carrega', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: [], error: new Error('x'), hasMore: false } as never);
    render(<CalendarioFerias />);
    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar a agenda');
  });

  it('displays current month label', () => {
    vi.mocked(useFeriasCursor).mockReturnValue({ data: [], hasMore: false } as never);
    render(<CalendarioFerias />);
    // Should show a month/year string
    const monthLabel = screen.getByText(/2026/i);
    expect(monthLabel).toBeInTheDocument();
  });
});
