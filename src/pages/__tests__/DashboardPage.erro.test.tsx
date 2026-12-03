/**
 * Etapa 073 (docs/qa/04-PLANO.md) — Dashboard não pode transformar consulta
 * falha em "0".
 *
 * O client do Supabase não lança: devolve `{ data: null, error }`. Antes as 12
 * consultas de `useDashboardStats` liam só `data`/`count`, então uma falha
 * virava KPI com 0 colaboradores, folha R$ 0,00 e "nenhuma pendência" — o
 * usuário lia como "não existe nada" quando na verdade não foi possível ler.
 * Aqui a consulta falha de verdade e a tela precisa mostrar o estado de erro.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const falhar = vi.hoisted(() => ({ ativo: true }));

const ERRO = { message: 'permission denied for table colaboradores', code: '42501' };

const respostaErro = () => ({ data: null, count: null, error: ERRO });

const consultaFalsa = () => {
  const encadeavel: Record<string, unknown> = {};
  const mesmo = () => encadeavel;
  for (const metodo of ['select', 'eq', 'neq', 'gte', 'lte', 'filter', 'order', 'limit', 'in', 'is']) {
    encadeavel[metodo] = mesmo;
  }
  Object.defineProperty(encadeavel, 'then', {
    configurable: true,
    value: (resolve: (v: unknown) => unknown) => resolve(falhar.ativo ? respostaErro() : { data: [], count: 0, error: null }),
  });
  return encadeavel;
};

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => consultaFalsa(),
    rpc: () => consultaFalsa(),
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: () => undefined,
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'usuario-1' }, isAdmin: true }),
}));

vi.mock('@/hooks/useRealtimeDashboard', () => ({
  useRealtimeDashboard: () => ({ empresaAtualId: 'empresa-1' }),
}));

vi.mock('@/components/dashboard/MorningBriefing', () => ({ MorningBriefing: () => null }));
vi.mock('@/components/dashboard/useMorningBriefing', () => ({
  useMorningBriefing: () => ({ data: undefined, isLoading: false }),
}));
vi.mock('@/hooks/useExecutiveDashboard', () => ({
  useExecutiveKPIs: () => ({ data: undefined, isLoading: false }),
}));
vi.mock('@/components/admin/HealthTrendCard', () => ({ HealthTrendCard: () => null }));

import DashboardPage from '../DashboardPage';

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('DashboardPage — consulta que falha não vira zero', () => {
  beforeEach(() => {
    falhar.ativo = true;
  });

  it('mostra o estado de erro no lugar dos KPIs', async () => {
    renderPage();

    expect(await screen.findByTestId('estado-erro-consulta')).toBeInTheDocument();
    expect(screen.getByText('Não foi possível carregar os indicadores')).toBeInTheDocument();
    expect(screen.getByText('Indicadores indisponíveis até a consulta ser refeita.')).toBeInTheDocument();
  });

  it('não exibe KPI zerado quando a leitura falha', async () => {
    renderPage();

    await screen.findByTestId('estado-erro-consulta');
    expect(screen.queryByText('Colaboradores Ativos')).not.toBeInTheDocument();
    expect(screen.queryByText('Folha Mensal')).not.toBeInTheDocument();
    expect(screen.queryByText('Férias Pendentes')).not.toBeInTheDocument();
  });

  it('oferece "Tentar novamente"', async () => {
    renderPage();

    await screen.findByTestId('estado-erro-consulta');
    expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument();
  });
});
