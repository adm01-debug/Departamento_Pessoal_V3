import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage from '@/pages/DashboardPage';

// O Dashboard assina realtime (Pendências/Atividades). O efeito do hook cria o
// canal logo na montagem; sem o duble, `supabase.channel` estoura antes de o
// ramo de erro renderizar — e o alvo aqui (etapa 073) é a leitura que falha.
vi.mock('@/hooks/useRealTimeSubscription', () => ({
  useRealTimeSubscription: vi.fn(),
}));

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => fromMock(...a),
    rpc: vi.fn(),
    auth: { getUser: vi.fn() },
    channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
    removeChannel: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, isAdmin: true }),
}));

vi.mock('@/hooks/useRealtimeDashboard', () => ({
  useRealtimeDashboard: () => ({ empresaAtualId: 'emp-1' }),
}));

// Isola o alvo: o defeito da etapa 073 é o `queryFn` do dashboard, não os cards.
vi.mock('@/components/dashboard/useMorningBriefing', () => ({
  useMorningBriefing: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/hooks/useExecutiveDashboard', () => ({
  useExecutiveKPIs: () => ({ data: null, isLoading: false }),
}));
vi.mock('@/components/dashboard/DashboardHeader', () => ({
  DashboardHeader: () => <div data-testid="header" />,
}));
vi.mock('@/components/dashboard/MetricCard', () => ({
  MetricCard: ({ title, value }: { title: string; value: unknown }) => (
    <div data-testid="metric-card">
      {title}: {String(value)}
    </div>
  ),
}));
vi.mock('@/components/ui/module-skeleton', () => {
  const nomes = [
    'KPICardSkeleton',
    'TableRowSkeleton',
    'TableSkeleton',
    'CardSkeleton',
    'DashboardSkeleton',
    'ListPageSkeleton',
    'StatCardSkeleton',
    'GridCardSkeleton',
    'ChartSkeleton',
  ];
  return Object.fromEntries(
    nomes.map((nome) => [
      nome,
      function Skeleton() {
        const React = require('react') as typeof import('react');
        return React.createElement('div', { 'data-testid': 'skeleton' });
      },
    ])
  );
});

/** Encadeamento que resolve SEMPRE com erro do PostgREST (o que o RLS faz). */
function cadeiaComErro() {
  const erro = { message: 'permission denied for table folhas_pagamento', code: '42501' };
  const resposta = Promise.resolve({ data: null, count: null, error: erro });
  const encadeavel: Record<string, unknown> = {
    then: resposta.then.bind(resposta),
    catch: resposta.catch.bind(resposta),
    finally: resposta.finally.bind(resposta),
  };
  for (const metodo of ['select', 'eq', 'neq', 'gte', 'lte', 'order', 'limit']) {
    encadeavel[metodo] = vi.fn(() => encadeavel);
  }
  return encadeavel;
}

beforeEach(() => {
  fromMock.mockReset();
  fromMock.mockImplementation(() => cadeiaComErro());
});

describe('DashboardPage — falha de leitura (etapa 073)', () => {
  it('mostra estado de erro e NÃO publica zeros como se fossem indicadores reais', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByTestId('dashboard-erro')).toBeInTheDocument();
    expect(screen.queryAllByTestId('metric-card')).toHaveLength(0);
    expect(screen.queryByText(/Colaboradores Ativos/)).toBeNull();
    expect(screen.queryByText(/R\$ 0,00/)).toBeNull();
    // Não pode anunciar "sistema vazio": a falha não é ausência de dado.
    expect(screen.queryByText(/Bem-vindo ao Sistema DP/)).toBeNull();
  });
});
