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

// Os dois cards fundidos (`SaudeResumoCard`, `AlertasProximasCard`) vieram da
// branch `muri` e nunca tinham teste. O risco que eles carregam é justamente o
// de uma fusão: sumir um dos widgets que já estavam no dashboard. Cada caso
// abaixo trava a presença de um widget DENTRO do card fundido.
vi.mock('../dashboard/WorkforceHealthScore', () => ({
  WorkforceHealthScore: ({ bare }: { bare?: boolean }) => <div data-testid="saude-rh" data-bare={String(!!bare)} />,
}));
vi.mock('../dashboard/ResumoOperacionalCard', () => ({
  ResumoOperacionalCard: ({ bare }: { bare?: boolean }) => (
    <div data-testid="resumo-operacional" data-bare={String(!!bare)} />
  ),
}));
vi.mock('../dashboard/analytics/widgets', async (importOriginal) => ({
  // O resto do módulo continua real: mockar o módulo inteiro por um export só
  // derrubaria qualquer outro consumidor dele nesta suíte.
  ...(await importOriginal<Record<string, unknown>>()),
  AlertasRHWidget: () => <div data-testid="alertas-rh" />,
}));
vi.mock('../dashboard/ProximasAtividadesCard', () => ({
  ProximasAtividadesCard: ({ maxItems }: { maxItems?: number }) => (
    <div data-testid="proximas-atividades" data-max-items={String(maxItems)} />
  ),
}));

import { SaudeResumoCard, AlertasProximasCard } from '../dashboard/SaudeResumoCard';

describe('SaudeResumoCard', () => {
  const props = {
    turnover: 3,
    absenteismo: 1.5,
    cadastrosCompletos: 40,
    totalColaboradores: 42,
    feriasPendentes: 2,
    briefing: undefined,
    pendencias: undefined,
  };

  it('mantém os dois widgets juntos: Saúde RH e Resumo Operacional', () => {
    render(<SaudeResumoCard {...props} />);
    expect(screen.getByTestId('saude-rh')).toBeInTheDocument();
    expect(screen.getByTestId('resumo-operacional')).toBeInTheDocument();
  });

  it('embute os widgets no modo bare, sem o card próprio de cada um', () => {
    render(<SaudeResumoCard {...props} />);
    expect(screen.getByTestId('saude-rh')).toHaveAttribute('data-bare', 'true');
    expect(screen.getByTestId('resumo-operacional')).toHaveAttribute('data-bare', 'true');
  });
});

describe('AlertasProximasCard', () => {
  it('mantém os dois widgets juntos: Alertas de RH e Próximas Atividades', () => {
    render(<AlertasProximasCard briefing={undefined} />);
    expect(screen.getByTestId('alertas-rh')).toBeInTheDocument();
    expect(screen.getByTestId('proximas-atividades')).toBeInTheDocument();
  });

  it('limita as próximas atividades a 3 para caber no card fundido', () => {
    render(<AlertasProximasCard briefing={undefined} />);
    expect(screen.getByTestId('proximas-atividades')).toHaveAttribute('data-max-items', '3');
  });

  it('mantém Alertas de RH acima de Próximas Atividades na mesma coluna', () => {
    render(<AlertasProximasCard briefing={undefined} />);
    const alertas = screen.getByTestId('alertas-rh');
    const proximas = screen.getByTestId('proximas-atividades');
    expect(alertas.compareDocumentPosition(proximas) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
