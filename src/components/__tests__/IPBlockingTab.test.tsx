import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(),
  useMutation: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
  useQueryClient: vi.fn(() => ({ invalidateQueries: vi.fn() })),
}));

const upsert = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('@/integrations/supabase/client.base', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      upsert,
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
    })),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div role="dialog">{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogTrigger: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock('@/components/ui/spinner', () => ({
  Spinner: ({ size }: { size?: string }) => <div data-testid="spinner" data-size={size} />,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange }: { checked?: boolean; onCheckedChange?: (checked: boolean) => void }) => (
    <input type="checkbox" role="switch" checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} />
  ),
}));

import { useMutation, useQuery } from '@tanstack/react-query';
import { IPBlockingTab } from '../settings/IPBlockingTab';

const MOCK_IPS = [
  { id: 'i1', ip_address: '192.168.1.100', reason: 'Tentativa de força bruta', permanent: true, expires_at: null },
  { id: 'i2', ip_address: '10.0.0.5', reason: null, permanent: false, expires_at: '2099-12-31T23:59:59Z' },
];

describe('IPBlockingTab', () => {
  it('shows spinner when loading', () => {
    vi.mocked(useQuery).mockReturnValue({ data: undefined, isLoading: true } as never);
    render(<IPBlockingTab />);
    expect(screen.getByTestId('spinner')).toBeInTheDocument();
  });

  it('renders IPs Bloqueados title', () => {
    vi.mocked(useQuery).mockReturnValue({ data: [], isLoading: false } as never);
    render(<IPBlockingTab />);
    expect(screen.getByText('IPs Bloqueados')).toBeInTheDocument();
  });

  it('renders Bloquear IP button', () => {
    vi.mocked(useQuery).mockReturnValue({ data: [], isLoading: false } as never);
    render(<IPBlockingTab />);
    expect(screen.getAllByText('Bloquear IP').length).toBeGreaterThanOrEqual(1);
  });

  it('shows empty state when no ips', () => {
    vi.mocked(useQuery).mockReturnValue({ data: [], isLoading: false } as never);
    render(<IPBlockingTab />);
    expect(screen.getByText('Nenhum IP bloqueado')).toBeInTheDocument();
  });

  it('renders stat labels', () => {
    vi.mocked(useQuery).mockReturnValue({ data: MOCK_IPS, isLoading: false } as never);
    render(<IPBlockingTab />);
    expect(screen.getByText('Total Bloqueados')).toBeInTheDocument();
    expect(screen.getByText('Ativos')).toBeInTheDocument();
    expect(screen.getByText('Expirados')).toBeInTheDocument();
  });

  it('renders ip_address in table', () => {
    vi.mocked(useQuery).mockReturnValue({ data: MOCK_IPS, isLoading: false } as never);
    render(<IPBlockingTab />);
    expect(screen.getByText('192.168.1.100')).toBeInTheDocument();
    expect(screen.getByText('10.0.0.5')).toBeInTheDocument();
  });

  it('renders Permanente and Temporário badges', () => {
    vi.mocked(useQuery).mockReturnValue({ data: MOCK_IPS, isLoading: false } as never);
    render(<IPBlockingTab />);
    expect(screen.getByText('Permanente')).toBeInTheDocument();
    expect(screen.getByText('Temporário')).toBeInTheDocument();
  });

  it('bloquear de novo renova o mesmo IP em vez de duplicar', async () => {
    const opcoes: { mutationFn: () => Promise<void> }[] = [];
    vi.mocked(useMutation).mockImplementation(((o: (typeof opcoes)[number]) => {
      opcoes.push(o);
      return { mutate: vi.fn(), isPending: false };
    }) as never);
    vi.mocked(useQuery).mockReturnValue({ data: [], isLoading: false } as never);
    render(<IPBlockingTab />);
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: '203.0.113.7' } });
    // Bloquear é a penúltima mutação da última renderização; desbloquear é a última.
    await opcoes[opcoes.length - 2].mutationFn();
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({ ip_address: '203.0.113.7', permanent: true, expires_at: null }),
      { onConflict: 'ip_address' }
    );
  });
});
