import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PontoPage from '@/pages/PontoPage';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => fromMock(...a),
    rpc: vi.fn(),
    auth: { getUser: vi.fn() },
    channel: () => ({ on: () => ({ subscribe: () => ({}) }), subscribe: () => ({}) }),
    removeChannel: vi.fn(),
    storage: { from: () => ({ createSignedUrl: vi.fn(), upload: vi.fn() }) },
  },
}));

vi.mock('@/contexts', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'ana@empresa.com', name: 'Ana' } }),
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'ana@empresa.com', name: 'Ana' } }),
}));
vi.mock('@/hooks/usePontoDashboard', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
  usePontoOffline: () => ({ offlineBatidasCount: 0 }),
  periodoDoMesCorrente: () => ({ inicio: '2026-12-01', fim: '2026-12-31' }),
  useColaboradoresEquipePonto: () => ({ data: [] }),
  usePodeGerirPonto: () => false,
  useRegistrosPontoEmpresa: () => ({ data: [] }),
  useSolicitacoesAjustePontoPendentes: () => ({ data: 0 }),
}));
vi.mock('@/hooks', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
  usePontoOffline: () => ({ offlineBatidasCount: 0 }),
}));
vi.mock('@/services/pontoOfflineService', () => ({ pontoOfflineService: {} }));
vi.mock('@/services', () => ({
  pontoService: {},
  batidasPontoService: { listarBatidasDoDia: vi.fn(), listarBatidasDaSemana: vi.fn() },
}));
vi.mock('@/services/edgeFunctionsService', () => ({ edgeFunctionsService: {} }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => <div /> }));
vi.mock('@/components/ponto/GestaoRegistrosPonto', () => ({ GestaoRegistrosPonto: () => <div /> }));
vi.mock('@/components/ponto/PontoClockRegister', () => ({ PontoClockRegister: () => <div /> }));
vi.mock('@/components/ponto/PontoTodayCard', () => ({ PontoTodayCard: () => <div /> }));
vi.mock('@/components/ponto/PontoWeekSummary', () => ({ PontoWeekSummary: () => <div>semana</div> }));
vi.mock('@/components/ponto/PontoStreakCard', () => ({ PontoStreakCard: () => <div /> }));
vi.mock('@/components/ponto/PontoCharts', () => ({ PontoCharts: () => <div /> }));
vi.mock('@/components/ponto/PontoAdjustmentRequests', () => ({ PontoAdjustmentRequests: () => <div /> }));
vi.mock('@/components/ponto/AuditoriaPonto', () => ({ AuditoriaPonto: () => <div /> }));
vi.mock('@/components/ponto/GestaoPontoAnalytics', () => ({ GestaoPontoAnalytics: () => <div /> }));
vi.mock('@/components/ponto/PontoGeofencingPainel', () => ({ PontoGeofencingPainel: () => <div /> }));
vi.mock('@/components/ponto/PontoIndicadoresKpi', () => ({ PontoIndicadoresKpi: () => <div /> }));
vi.mock('@/components/ponto/PontoEquipeStatusCard', () => ({ PontoEquipeStatusCard: () => <div /> }));
vi.mock('@/components/ponto/PontoBancoHorasCard', () => ({ PontoBancoHorasCard: () => <div /> }));
vi.mock('@/components/ponto/PontoPendenciasCard', () => ({ PontoPendenciasCard: () => <div /> }));
vi.mock('@/components/ponto/PontoFechamentoCard', () => ({ PontoFechamentoCard: () => <div /> }));
vi.mock('@/components/ponto/EspelhosPapelPanel', () => ({ EspelhosPapelPanel: () => <div /> }));

function cadeiaComErro() {
  const erro = { message: 'permission denied for table registros_ponto', code: '42501' };
  const resposta = Promise.resolve({ data: null, count: null, error: erro });
  const encadeavel: Record<string, unknown> = {
    then: resposta.then.bind(resposta),
    catch: resposta.catch.bind(resposta),
    finally: resposta.finally.bind(resposta),
  };
  for (const metodo of ['select', 'eq', 'neq', 'in', 'gte', 'lte', 'order', 'limit', 'maybeSingle', 'single']) {
    encadeavel[metodo] = vi.fn(() => encadeavel);
  }
  return encadeavel;
}

beforeEach(() => {
  fromMock.mockReset();
  fromMock.mockImplementation(() => cadeiaComErro());
});

describe('PontoPage — falha de leitura (etapa 075)', () => {
  it('avisa que não conseguiu carregar, em vez de mostrar o dia como se não houvesse batida', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PontoPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const alerta = await screen.findByTestId('ponto-erro');
    expect(alerta.textContent).toMatch(/não foi possível carregar/i);
    expect(alerta.textContent).toMatch(/NÃO significa que você não tem registro/i);
    expect(screen.queryByText('semana')).toBeNull();
  });
});
