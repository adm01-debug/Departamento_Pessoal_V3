/**
 * @fileoverview Etapa 075 (docs/qa/04-PLANO.md) — a tela de ponto tem 8 consultas
 * e nenhuma tratava `error`: a falha virava `null`/`[]` e a tela mostrava dia sem
 * batida em vez de erro. Agora o erro sobe (`unwrap`) e a tela mostra estado de
 * erro com retentativa, mais um estado de carregando antes de resolver.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { PostgrestError } from '@supabase/supabase-js';

const erroConsulta = {
  message: 'permission denied for table registros_ponto',
  code: '42501',
  details: null,
  hint: null,
} as unknown as PostgrestError;

let respostas: { data: unknown; error: PostgrestError | null } = { data: null, error: null };

// Objeto encadeável: qualquer método devolve ele mesmo e o `await` resolve com
// `respostas`, reproduzindo o client Supabase devolvendo `{ data, error }`.
const cadeia: Record<string, unknown> = {};
for (const metodo of ['select', 'eq', 'in', 'gte', 'order', 'limit', 'maybeSingle', 'single', 'is', 'neq']) {
  cadeia[metodo] = vi.fn(() => cadeia);
}
cadeia.then = (resolve: (valor: unknown) => unknown) => resolve(respostas);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => cadeia),
    rpc: vi.fn(() => cadeia),
    channel: vi.fn(() => ({ on: vi.fn(() => ({ subscribe: vi.fn() })), subscribe: vi.fn() })),
    removeChannel: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1', email: 'colab@empresa.com', name: 'Colab Teste' } }),
}));

vi.mock('@/contexts', async () => {
  const real = await vi.importActual<Record<string, unknown>>('@/contexts');
  return {
    ...real,
    useAuth: () => ({ user: { id: 'user-1', email: 'colab@empresa.com', name: 'Colab Teste' } }),
  };
});

vi.mock('@/hooks', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
  usePontoOffline: () => ({ addOffline: vi.fn(), offlineBatidasCount: 0 }),
}));

vi.mock('@/hooks/usePontoDashboard', () => ({
  periodoDoMesCorrente: () => '2026-01',
  useColaboradoresEquipePonto: () => ({ data: [] }),
  useRegistrosPontoEmpresa: () => ({ data: [] }),
  useSolicitacoesAjustePontoPendentes: () => ({ data: 0 }),
}));

vi.mock('@/services', () => ({
  pontoService: {},
  batidasPontoService: { listarPorData: vi.fn(async () => []) },
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { invoke: vi.fn() },
}));

vi.mock('@/components/ponto/PontoClockRegister', () => ({
  PontoClockRegister: () => <div data-testid="ponto-clock-register" />,
}));

// Diálogos da barra de ações usam useEmpresas real; mock evita efeito colateral.
vi.mock('@/components/ponto/ImportarAFDTDialog', () => ({ ImportarAFDTDialog: () => null }));
vi.mock('@/components/ponto/GerarAEJDialog', () => ({ GerarAEJDialog: () => null }));
vi.mock('@/components/ponto/GerarAFDDialog', () => ({ GerarAFDDialog: () => null }));
vi.mock('@/components/ponto/AssinarEspelhoDialog', () => ({ AssinarEspelhoDialog: () => null }));

// Widgets de conteúdo: só interessa o ramo de erro/carregando desta página.
vi.mock('@/components/ponto/PontoIndicadoresKpi', () => ({ PontoIndicadoresKpi: () => null }));
vi.mock('@/components/ponto/PontoStreakCard', () => ({ PontoStreakCard: () => null }));
vi.mock('@/components/ponto/PontoCharts', () => ({ PontoCharts: () => null }));
vi.mock('@/components/ponto/PontoTodayCard', () => ({ PontoTodayCard: () => null }));
vi.mock('@/components/ponto/PontoWeekSummary', () => ({ PontoWeekSummary: () => null }));
vi.mock('@/components/ponto/GestaoRegistrosPonto', () => ({ GestaoRegistrosPonto: () => null }));
vi.mock('@/components/ponto/PontoAdjustmentRequests', () => ({ PontoAdjustmentRequests: () => null }));
vi.mock('@/components/ponto/PontoBancoHorasCard', () => ({ PontoBancoHorasCard: () => null }));
vi.mock('@/components/ponto/PontoPendenciasCard', () => ({ PontoPendenciasCard: () => null }));
vi.mock('@/components/ponto/PontoFechamentoCard', () => ({ PontoFechamentoCard: () => null }));
vi.mock('@/components/ponto/PontoEquipeStatusCard', () => ({ PontoEquipeStatusCard: () => null }));
vi.mock('@/components/ponto/PontoGeofencingPainel', () => ({ PontoGeofencingPainel: () => null }));
vi.mock('@/components/ponto/EspelhosPapelPanel', () => ({ EspelhosPapelPanel: () => null }));
vi.mock('@/components/ponto/GestaoPontoAnalytics', () => ({ GestaoPontoAnalytics: () => null }));
vi.mock('@/components/ponto/AuditoriaPonto', () => ({ AuditoriaPonto: () => null }));

import PontoPage from '@/pages/PontoPage';

function renderizar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PontoPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  respostas = { data: null, error: null };
});

describe('PontoPage — falha de consulta', () => {
  it('mostra o estado de erro quando as consultas falham', async () => {
    respostas = { data: null, error: erroConsulta };
    renderizar();

    const estadoErro = await screen.findByTestId('estado-erro-consulta');
    expect(estadoErro).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar os dados do ponto')).toBeTruthy();
  });

  it('oferece retentativa no estado de erro', async () => {
    respostas = { data: null, error: erroConsulta };
    renderizar();

    expect(await screen.findByRole('button', { name: /Tentar novamente/i })).toBeTruthy();
  });

  it('mostra carregando antes de resolver as consultas', async () => {
    renderizar();

    expect(screen.getByTestId('ponto-carregando')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('ponto-carregando')).toBeNull());
  });

  it('não mostra o estado de erro quando as consultas funcionam', async () => {
    respostas = { data: [{ horas: '00:00', tipo: 'credito' }], error: null };
    renderizar();

    await waitFor(() => expect(screen.queryByTestId('ponto-carregando')).toBeNull());
    expect(screen.queryByTestId('estado-erro-consulta')).toBeNull();
  });
});
