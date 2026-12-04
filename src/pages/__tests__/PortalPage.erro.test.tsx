import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import PortalPage from '@/pages/PortalPage';

const { fromMock } = vi.hoisted(() => ({ fromMock: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (...a: unknown[]) => fromMock(...a),
    rpc: vi.fn(),
    auth: { getUser: vi.fn() },
    storage: { from: () => ({ createSignedUrl: vi.fn() }) },
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'ana@empresa.com', name: 'Ana' } }),
}));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/hooks/useColaboradorVinculo', () => ({ useColaboradorVinculo: () => ({ colaboradorId: 'c-1' }) }));
vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: vi.fn() }));
vi.mock('@/components/portal/PortalRegimentoCard', () => ({ PortalRegimentoCard: () => <div /> }));

// As abas só são montadas no caminho feliz; aqui o alvo é o estado da tela.
vi.mock('@/components/portal/PortalOverviewTab', () => ({ PortalOverviewTab: () => <div>overview</div> }));
vi.mock('@/components/portal/PortalFinanceiroTab', () => ({ PortalFinanceiroTab: () => <div>financeiro</div> }));
vi.mock('@/components/portal/PortalDocumentosTab', () => ({ PortalDocumentosTab: () => <div /> }));
vi.mock('@/components/portal/PortalMeusDadosTab', () => ({ PortalMeusDadosTab: () => <div /> }));

function cadeiaComErro() {
  const erro = { message: 'permission denied for table holerites', code: '42501' };
  const resposta = Promise.resolve({ data: null, count: null, error: erro });
  const encadeavel: Record<string, unknown> = {
    then: resposta.then.bind(resposta),
    catch: resposta.catch.bind(resposta),
    finally: resposta.finally.bind(resposta),
  };
  for (const metodo of ['select', 'eq', 'neq', 'in', 'gte', 'lte', 'order', 'limit', 'maybeSingle']) {
    encadeavel[metodo] = vi.fn(() => encadeavel);
  }
  return encadeavel;
}

beforeEach(() => {
  fromMock.mockReset();
  fromMock.mockImplementation(() => cadeiaComErro());
});

describe('PortalPage — falha de leitura (etapa 074)', () => {
  it('mostra erro em vez de tela vazia, e não afirma que o colaborador não tem holerite', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PortalPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByTestId('portal-erro')).toBeInTheDocument();
    expect(screen.queryByText('overview')).toBeNull();
    expect(screen.queryByText('financeiro')).toBeNull();
  });

  it('nunca expõe a mensagem crua do banco ao colaborador', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PortalPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const alerta = await screen.findByTestId('portal-erro');
    expect(alerta.textContent).not.toMatch(/permission denied|42501|portal:holerites|table holerites/i);
  });
});
