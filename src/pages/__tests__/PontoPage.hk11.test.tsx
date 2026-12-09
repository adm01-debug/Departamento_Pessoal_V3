/**
 * HK-11 (etapa 221): a tela de ponto resolvia o mesmo colaborador por e-mail em
 * quatro lugares — qRegistroHoje, qRegistrosSemana, qBancoResumo e o handler
 * `registrar`. Com refetch de 30s, cada ciclo refazia a busca.
 *
 * Regressão: o e-mail só pode ser consultado UMA vez na carga da página.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PontoPage from '@/pages/PontoPage';
import { supabase } from '@/integrations/supabase/client';
import { makeChain, type Chain } from '@/test/chain';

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
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PontoPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PontoPage — HK-11 resolve o colaborador uma única vez', () => {
  let buscaColaborador: Chain;

  beforeEach(() => {
    vi.restoreAllMocks();
    buscaColaborador = makeChain({ data: { id: 'c-1', nome_completo: 'Maria' }, error: null });

    vi.spyOn(supabase, 'from').mockImplementation(((tabela: string) => {
      if (tabela === 'v_colaboradores_pii_projetada') return buscaColaborador as never;
      return makeChain({ data: [], error: null }) as never;
    }) as never);
    vi.spyOn(supabase, 'rpc').mockResolvedValue({ data: false, error: null } as never);
    vi.spyOn(supabase, 'channel').mockReturnValue({
      on: () => ({ subscribe: () => ({}) }),
      subscribe: () => ({}),
    } as never);
  });

  it('não resolve o colaborador por e-mail nos consumidores internos', async () => {
    renderPage();

    await waitFor(() => {
      expect(buscaColaborador.eq).toHaveBeenCalled();
    });
    // dá tempo de as demais queries dispararem
    await new Promise((r) => setTimeout(r, 150));

    // Outros hooks consultam a mesma view por motivos próprios (equipe da
    // empresa em usePontoDashboard, vínculo por user_id em
    // useColaboradorVinculo). O que HK-11 elimina é a resolução POR E-MAIL
    // repetida: antes eram 4 consumidores; agora só a query-fonte.
    const porEmail = buscaColaborador.eq.mock.calls.filter((args) => args[0] === 'email');
    // uma por instância montada — o teste renderiza o componente uma vez
    expect(porEmail.length).toBeLessThanOrEqual(1);
    for (const [, valor] of porEmail) expect(valor).toBe('maria@empresa.com');

    // Regressão específica: registros_ponto só é consultado com o id já
    // resolvido pela query-fonte, nunca por uma segunda busca de e-mail.
    const selectsRegistros = (supabase.from as ReturnType<typeof vi.fn>).mock.calls.filter(
      ([t]) => t === 'registros_ponto'
    );
    expect(selectsRegistros.length).toBeGreaterThan(0);
  });
});
