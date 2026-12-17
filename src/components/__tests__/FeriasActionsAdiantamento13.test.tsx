/**
 * Gate do botão de adiantamento do 13º em FeriasActions.
 *
 * Cobre o que a tela passou a ler da view `v_ferias_adiant13_elegibilidade`:
 * prazo legal e duplicidade no ano-exercício, além das flags da própria férias.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children?: ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children?: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children?: ReactNode }) => children,
  TooltipContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useAuth: () => ({
      user: { id: 'user-1', email: 'rh@empresa.com' },
      session: { access_token: 'token' },
      isReady: true,
      loading: false,
      isAdmin: false,
      hasRole: () => true,
    }),
  };
});

const mutate13 = vi.fn();
vi.mock('@/hooks/ferias/useAdiantamento13', () => ({
  useSolicitarAdiantamento13: () => ({ mutate: mutate13, isPending: false }),
}));

const mockElegibilidade = vi.fn();
vi.mock('@/hooks/ferias/useElegibilidadeAdiantamento13', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useElegibilidadeAdiantamento13: () => mockElegibilidade() };
});

vi.mock('@/hooks/useAssinarAvisoFerias', () => ({
  useAssinarAvisoFerias: () => ({ baixarAvisoAssinado: vi.fn(), assinar: vi.fn(), loading: false }),
}));

vi.mock('@/utils/feriasPDF', () => ({ feriasPDF: { gerarRecibo: vi.fn() } }));

import { FeriasActions } from '../ferias/FeriasActions';

const SOLICITACAO = {
  id: 'sol-1',
  colaborador_id: 'c1',
  empresa_id: 'e1',
  data_inicio: '2099-07-01',
  data_fim: '2099-07-30',
  aprovado_gestor: false,
  aprovado_rh: false,
  enviado_contabilidade: false,
  cancelado: false,
  status: 'solicitada',
} as const;

const PROPS = {
  solicitacao: SOLICITACAO,
  onAprovarGestor: vi.fn(),
  onAprovarRH: vi.fn(),
  onEnviarContabilidade: vi.fn(),
  onRejeitar: vi.fn(),
  onCancelar: vi.fn(),
};

function linhaView(over: Record<string, unknown> = {}) {
  return {
    'sol-1': {
      ferias_id: 'sol-1',
      empresa_id: 'e1',
      colaborador_id: 'c1',
      data_inicio: '2099-07-01',
      ano_exercicio: 2099,
      ja_solicitado: false,
      dentro_do_prazo: true,
      sem_duplicidade: true,
      ...over,
    },
  };
}

function render(elegibilidade: unknown) {
  mockElegibilidade.mockReturnValue({ data: elegibilidade, isLoading: false });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return rtlRender(
    <QueryClientProvider client={client}>
      <FeriasActions {...PROPS} />
    </QueryClientProvider>
  );
}

function botao13() {
  return screen.queryByRole('button', { name: /adiantamento 13/i });
}

describe('FeriasActions — gate do adiantamento do 13º', () => {
  it('habilita o botão quando a view diz que é elegível', () => {
    render(linhaView());
    const btn = botao13();
    expect(btn).toBeInTheDocument();
    expect(btn).not.toBeDisabled();
  });

  it('desabilita e explica quando o prazo legal expirou', () => {
    render(linhaView({ dentro_do_prazo: false }));
    expect(screen.getByRole('button', { name: /Prazo legal expirado/i })).toBeDisabled();
  });

  it('desabilita e explica quando já houve adiantamento no ano', () => {
    render(linhaView({ sem_duplicidade: false }));
    expect(screen.getByRole('button', { name: /já recebeu o adiantamento do 13º/i })).toBeDisabled();
  });

  it('esconde o botão quando o adiantamento já foi solicitado', () => {
    render(linhaView({ ja_solicitado: true }));
    expect(botao13()).not.toBeInTheDocument();
  });

  it('desabilita enquanto a view não respondeu, em vez de deixar clicar às cegas', () => {
    render(undefined);
    expect(screen.getByRole('button', { name: /Elegibilidade do adiantamento ainda não carregada/i })).toBeDisabled();
  });
});
