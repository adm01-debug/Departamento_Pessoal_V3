import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(() => ({
    data: null,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  })),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    rpc: vi.fn(() => ({ data: [], error: null })),
  },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: ReactNode }) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
    <button onClick={onClick}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.ComponentProps<'input'>) => <input {...props} />,
}));

vi.mock('date-fns', () => ({
  formatDistanceToNow: vi.fn(() => 'há 2 horas'),
}));

vi.mock('date-fns/locale', () => ({ ptBR: {} }));

import { UnifiedAuditSection } from '../admin/UnifiedAuditSection';

describe('UnifiedAuditSection', () => {
  it('renders Log de Auditoria Unificado title', () => {
    render(<UnifiedAuditSection />);
    expect(screen.getByText(/Log de Auditoria Unificado/i)).toBeInTheDocument();
  });

  it('renders 0 eventos badge initially', () => {
    render(<UnifiedAuditSection />);
    expect(screen.getByText('0 eventos')).toBeInTheDocument();
  });

  it('renders Buscar button', () => {
    render(<UnifiedAuditSection />);
    expect(screen.getByText('Buscar')).toBeInTheDocument();
  });

  it('shows prompt to click Buscar initially', () => {
    render(<UnifiedAuditSection />);
    expect(screen.getByText(/Clique em Buscar/i)).toBeInTheDocument();
  });

  it('renders filter input', () => {
    render(<UnifiedAuditSection />);
    const input = screen.getByRole('textbox');
    expect(input).toBeInTheDocument();
  });

  it('shows Nenhum evento when data is empty after search', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValue({
      data: [],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    } as never);
    render(<UnifiedAuditSection />);
    await userEvent.click(screen.getByText('Buscar'));
    expect(await screen.findByText(/Nenhum evento no período/i)).toBeInTheDocument();
  });

  it('shows skeleton while loading', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValue({
      data: null,
      isLoading: true,
      isError: false,
      refetch: vi.fn(),
    } as never);
    render(<UnifiedAuditSection />);
    await userEvent.click(screen.getByText('Buscar'));
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum evento no período/i)).not.toBeInTheDocument();
  });

  it('shows error message when isError', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValue({
      data: null,
      isLoading: false,
      isError: true,
      refetch: vi.fn(),
    } as never);
    render(<UnifiedAuditSection />);
    await userEvent.click(screen.getByText('Buscar'));
    expect(await screen.findByText(/Falha ao carregar log unificado/i)).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum evento no período/i)).not.toBeInTheDocument();
  });
});
