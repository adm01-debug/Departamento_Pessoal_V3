import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, onClick, className }: { children?: ReactNode; onClick?: () => void; className?: string }) => (
      <div onClick={onClick} className={className}>
        {children}
      </div>
    ),
    button: ({ children, onClick }: { children?: ReactNode; onClick?: () => void }) => (
      <button onClick={onClick}>{children}</button>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: vi.fn(() => ({ isAdmin: true, hasRole: () => false })),
}));

// Mesma matriz `public.permissions` que o PermissionRoute lê. Padrão: nega
// (falha fechada) — cada caso concede o que precisa.
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: vi.fn(() => ({ pode: () => false })),
}));

vi.mock('@/lib/utils', () => ({ cn: (...c: unknown[]) => c.filter(Boolean).join(' ') }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel }: React.ComponentProps<'button'>) => (
    <button onClick={onClick} aria-label={ariaLabel}>
      {children}
    </button>
  ),
}));

vi.mock('lucide-react', () => ({
  Zap: () => <span />,
  UserPlus: () => <span />,
  DollarSign: () => <span />,
  Clock: () => <span />,
  Calendar: () => <span />,
  FileText: () => <span />,
  BarChart3: () => <span />,
  X: () => <span>X</span>,
  ChevronRight: () => <span />,
  ClipboardList: () => <span />,
  Calculator: () => <span />,
  Settings: () => <span />,
  Network: () => <span />,
}));

import { MobileQuickActions } from '../layout/MobileQuickActions';
import { useAuth } from '@/hooks/useAuth';
import { usePermissions } from '@/hooks/usePermissions';

describe('MobileQuickActions', () => {
  it('renders nothing when open=false', () => {
    const { container } = render(<MobileQuickActions open={false} onOpenChange={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders Ações Rápidas heading when open=true', () => {
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Ações Rápidas')).toBeTruthy();
  });

  it('renders all 10 quick action labels', () => {
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Novo Colaborador')).toBeTruthy();
    expect(screen.getByText('Calcular Folha')).toBeTruthy();
    expect(screen.getByText('Registrar Ponto')).toBeTruthy();
    expect(screen.getByText('Solicitar Férias')).toBeTruthy();
    expect(screen.getByText('Obrigações Fiscais')).toBeTruthy();
    expect(screen.getByText('Relatórios DP')).toBeTruthy();
    expect(screen.getByText('Pesquisas Clima')).toBeTruthy();
    expect(screen.getByText('Rescisão')).toBeTruthy();
    expect(screen.getByText('Configurações')).toBeTruthy();
    expect(screen.getByText('Organograma')).toBeTruthy();
  });

  it('shows Solicitar Férias to RH without admin', () => {
    vi.mocked(useAuth).mockReturnValueOnce({
      isAdmin: false,
      hasRole: (r: string) => r === 'rh',
    } as unknown as ReturnType<typeof useAuth>);
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Solicitar Férias')).toBeTruthy();
  });

  it('hides Solicitar Férias for roles that cannot insert ferias', () => {
    vi.mocked(useAuth).mockReturnValueOnce({
      isAdmin: false,
      hasRole: () => false,
    } as unknown as ReturnType<typeof useAuth>);
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.queryByText('Solicitar Férias')).toBeNull();
    expect(screen.getByText('Registrar Ponto')).toBeTruthy();
  });

  it('esconde Calcular Folha de quem nao tem folha.create na matriz', () => {
    vi.mocked(useAuth).mockReturnValueOnce({
      isAdmin: false,
      hasRole: (r: string) => r === 'gestor',
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(usePermissions).mockReturnValueOnce({
      pode: (r: string, a: string) => r === 'folha' && a === 'read',
    } as unknown as ReturnType<typeof usePermissions>);
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.queryByText('Calcular Folha')).toBeNull();
    expect(screen.getByText('Registrar Ponto')).toBeTruthy();
  });

  it('mostra Calcular Folha para quem tem folha.create na matriz', () => {
    vi.mocked(useAuth).mockReturnValueOnce({
      isAdmin: false,
      hasRole: () => false,
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(usePermissions).mockReturnValueOnce({
      pode: (r: string, a: string) => r === 'folha' && a === 'create',
    } as unknown as ReturnType<typeof usePermissions>);
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Calcular Folha')).toBeTruthy();
  });

  it('renders Fechar Painel button', () => {
    render(<MobileQuickActions open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Fechar Painel')).toBeTruthy();
  });

  it('calls onOpenChange(false) when X button clicked', () => {
    const onOpenChange = vi.fn();
    render(<MobileQuickActions open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByLabelText('Fechar'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls onOpenChange(false) when "Fechar Painel" button clicked', () => {
    const onOpenChange = vi.fn();
    render(<MobileQuickActions open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Fechar Painel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls navigate with /colaboradores/novo when Novo Colaborador clicked', () => {
    const onOpenChange = vi.fn();
    render(<MobileQuickActions open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Novo Colaborador').closest('button')!);
    expect(mockNavigate).toHaveBeenCalledWith('/colaboradores/novo');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls navigate with /ponto when Registrar Ponto clicked', () => {
    const onOpenChange = vi.fn();
    render(<MobileQuickActions open onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Registrar Ponto').closest('button')!);
    expect(mockNavigate).toHaveBeenCalledWith('/ponto');
  });

  it('calls onOpenChange(false) when backdrop clicked', () => {
    const onOpenChange = vi.fn();
    render(<MobileQuickActions open onOpenChange={onOpenChange} />);
    const backdrop = screen.getAllByRole('generic').find((el) => el.className?.includes('fixed inset-0'));
    if (backdrop) fireEvent.click(backdrop);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
