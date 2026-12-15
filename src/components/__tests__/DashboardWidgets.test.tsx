import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Users } from 'lucide-react';

const mockNavigate = vi.fn();

vi.mock('framer-motion', () => ({
  motion: {
    create:
      (Component: React.ElementType) =>
      ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => (
        <Component {...rest}>{children}</Component>
      ),
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
    button: ({
      children,
      onClick,
      ...props
    }: {
      children?: ReactNode;
      onClick?: () => void;
      [key: string]: unknown;
    }) => (
      <button onClick={onClick} {...props}>
        {children}
      </button>
    ),
  },
  useInView: () => true,
}));

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

import { QuickActionsGrid } from '../dashboard/QuickActionsGrid';

describe('QuickActionsGrid', () => {
  it('renders Ações Rápidas title', () => {
    render(<QuickActionsGrid />);
    expect(screen.getByText('Ações Rápidas')).toBeInTheDocument();
  });

  it('renders Novo Colaborador action', () => {
    render(<QuickActionsGrid />);
    expect(screen.getByText('Novo Colaborador')).toBeInTheDocument();
  });

  it('renders Calcular Folha action', () => {
    render(<QuickActionsGrid />);
    expect(screen.getByText('Calcular Folha')).toBeInTheDocument();
  });

  it('renders Férias / Ausências action', () => {
    render(<QuickActionsGrid />);
    expect(screen.getByText(/Férias/)).toBeInTheDocument();
  });

  it('renders Relatórios DP action', () => {
    render(<QuickActionsGrid />);
    expect(screen.getByText('Relatórios DP')).toBeInTheDocument();
  });

  it('navigates when action button clicked', async () => {
    const user = userEvent.setup();
    render(<QuickActionsGrid />);
    await user.click(screen.getByText('Novo Colaborador'));
    expect(mockNavigate).toHaveBeenCalledWith('/colaboradores/novo');
  });
});
