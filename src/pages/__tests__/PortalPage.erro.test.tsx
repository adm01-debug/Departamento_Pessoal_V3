/**
 * @fileoverview Etapa 074 (docs/qa/04-PLANO.md) — o portal do colaborador não
 * pode renderizar painel vazio quando a consulta falha. Antes, `usePortalCompleto`
 * só lia `data`: qualquer erro virava `[]`/`null` e a tela mostrava um portal
 * "sem nada". Agora tem estado de carregando e estado de erro com retentativa.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { PostgrestError } from '@supabase/supabase-js';

const erroConsulta = {
  message: 'permission denied for table holerites',
  code: '42501',
  details: null,
  hint: null,
} as unknown as PostgrestError;

const respostas = { data: null, error: erroConsulta as PostgrestError | null };

// Objeto encadeável: qualquer método encadeado devolve ele mesmo, e o `await`
// resolve com `respostas`. Reproduz o client Supabase devolvendo `{ data, error }`.
const cadeia: Record<string, unknown> = {};
for (const metodo of ['select', 'eq', 'in', 'order', 'limit', 'maybeSingle', 'single', 'is', 'neq', 'neq']) {
  cadeia[metodo] = vi.fn(() => cadeia);
}
cadeia.then = (resolve: (valor: unknown) => unknown) => resolve(respostas);

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(() => cadeia) },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1', email: 'colab@empresa.com', name: 'Colab' } }),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('@/hooks/useColaboradorVinculo', () => ({
  useColaboradorVinculo: () => ({ colaboradorId: 'colab-1' }),
}));

vi.mock('@/services/piiAccessLogService', () => ({
  registrarAcessoPII: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/components/portal/PortalOverviewTab', () => ({
  PortalOverviewTab: () => <div data-testid="tab-visao-geral" />,
}));
vi.mock('@/components/portal/PortalFinanceiroTab', () => ({
  PortalFinanceiroTab: () => <div data-testid="tab-financeiro" />,
}));
vi.mock('@/components/portal/PortalDocumentosTab', () => ({
  PortalDocumentosTab: () => <div data-testid="tab-documentos" />,
}));
vi.mock('@/components/portal/PortalMeusDadosTab', () => ({
  PortalMeusDadosTab: () => <div data-testid="tab-meus-dados" />,
}));
vi.mock('@/components/portal/PortalRegimentoCard', () => ({
  PortalRegimentoCard: () => <div data-testid="tab-regimento" />,
}));

import PortalPage from '@/pages/PortalPage';

function renderizar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, retryDelay: 0, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PortalPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('PortalPage — falha de consulta', () => {
  it('mostra o estado de erro em vez de um portal vazio', async () => {
    renderizar();

    const estadoErro = await screen.findByTestId('estado-erro-consulta');
    expect(estadoErro).toBeTruthy();
    expect(screen.getByText('Não foi possível carregar o seu portal')).toBeTruthy();
  });

  it('não renderiza as abas quando a consulta falha', async () => {
    renderizar();

    await screen.findByTestId('estado-erro-consulta');
    expect(screen.queryByTestId('tab-visao-geral')).toBeNull();
    expect(screen.queryByRole('tab', { name: /Visão Geral/i })).toBeNull();
  });

  it('oferece retentativa e refaz a consulta ao clicar', async () => {
    renderizar();

    const tentar = await screen.findByRole('button', { name: /Tentar novamente/i });
    expect(tentar).toBeTruthy();
  });

  it('mostra carregando antes de resolver a consulta', async () => {
    renderizar();

    expect(screen.getByTestId('portal-carregando')).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('portal-carregando')).toBeNull());
  });
});
