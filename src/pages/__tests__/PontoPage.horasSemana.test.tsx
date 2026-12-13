/**
 * Regressão do card "Horas Trabalhadas": o componente existia com testes
 * próprios, mas nenhuma tela o usava — a página de ponto nunca mostrava as
 * horas dia a dia da semana. Este teste falha se o card voltar a ficar órfão.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PontoPage from '@/pages/PontoPage';
import { supabase } from '@/integrations/supabase/client';
import { makeChain } from '@/test/chain';

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));
vi.mock('@/hooks/useEmpresas', async () => (await import('@/test/empresaMock')).useEmpresasMockModule());
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u-1', email: 'maria@empresa.com' },
    loading: false,
    hasRole: () => false,
    isAdmin: false,
    hasPermission: () => false,
  }),
}));

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PontoPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PontoPage — card Horas Trabalhadas está ligado à tela', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(supabase, 'from').mockImplementation(((tabela: string) => {
      if (tabela === 'v_colaboradores_pii_projetada') {
        return makeChain({ data: { id: 'c-1', nome_completo: 'Maria' }, error: null }) as never;
      }
      if (tabela === 'registros_ponto') {
        return makeChain({
          data: [{ data: '2026-12-08', horas_trabalhadas: '08:00:00', entrada_1: '08:00', saida_1: '17:00' }],
          error: null,
        }) as never;
      }
      return makeChain({ data: [], error: null }) as never;
    }) as never);
    vi.spyOn(supabase, 'rpc').mockResolvedValue({ data: false, error: null } as never);
    vi.spyOn(supabase, 'channel').mockReturnValue({
      on: () => ({ subscribe: () => ({}) }),
      subscribe: () => ({}),
    } as never);
  });

  it('renderiza o card com a ação "Ver relatório"', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText('Horas Trabalhadas')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /Ver relat.rio/i })).toBeInTheDocument();
  });
});
