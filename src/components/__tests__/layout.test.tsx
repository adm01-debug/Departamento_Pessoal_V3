import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { PageHeader } from '../layout/PageHeader';
import { BackButton } from '../layout/BackButton';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => <div {...rest}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

// Mock useNavigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = (await importOriginal()) as object;
  return { ...actual, useNavigate: () => mockNavigate };
});

describe('PageHeader', () => {
  it('renders title', () => {
    render(<PageHeader title="Colaboradores" />);
    expect(screen.getByText('Colaboradores')).toBeInTheDocument();
  });

  it('renders description when provided', () => {
    render(<PageHeader title="Folha" description="Gestão de folha de pagamento" />);
    expect(screen.getByText('Gestão de folha de pagamento')).toBeInTheDocument();
  });

  it('does not render description when omitted', () => {
    render(<PageHeader title="Dashboard" />);
    expect(screen.queryByRole('paragraph')).toBeNull();
  });

  it('renders actions slot', () => {
    render(<PageHeader title="Cargos" actions={<button>Adicionar</button>} />);
    expect(screen.getByText('Adicionar')).toBeInTheDocument();
  });
});

describe('BackButton', () => {
  it('does not render on root paths', () => {
    const { container } = render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <BackButton />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders on non-root paths', () => {
    render(
      <MemoryRouter initialEntries={['/colaboradores/123']}>
        <BackButton />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: /voltar/i })).toBeInTheDocument();
  });

  it('navigates back when clicked', async () => {
    const user = userEvent.setup();
    // simulate history.length > 2
    Object.defineProperty(window, 'history', {
      value: { length: 5 },
      configurable: true,
    });
    render(
      <MemoryRouter initialEntries={['/colaboradores/novo']}>
        <BackButton />
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: /voltar/i }));
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });

  it('navigates to fallback when history is short', async () => {
    const user = userEvent.setup();
    Object.defineProperty(window, 'history', {
      value: { length: 1 },
      configurable: true,
    });
    render(
      <MemoryRouter initialEntries={['/folha/calcular']}>
        <BackButton fallbackPath="/dashboard" />
      </MemoryRouter>
    );
    await user.click(screen.getByRole('button', { name: /voltar/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });
});
