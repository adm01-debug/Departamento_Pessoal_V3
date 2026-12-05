import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

vi.mock('@/components/ui/tooltipGrafico', () => ({
  TooltipGrafico: () => null,
  ConteudoTooltipGrafico: () => null,
  ConteudoTooltipRosca: () => null,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) },
  },
}));

import { MetabaseEmbed } from '../metabase/MetabaseEmbed';

const dados = {
  headcountPorDepartamento: [{ departamento: 'Comercial', value: 7 }],
  folha: [{ mes: 'nov/26', bruto: 123.4, liquido: 99.9 }],
  esocial: [],
  provisoes: [],
};

function envolver(children: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('MetabaseEmbed — fallback sem dados fictícios', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ metabaseOk: false, dashboardId: 1, message: 'Metabase não configurado' }), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
      )
    );
    Object.defineProperty(globalThis, 'ResizeObserver', {
      value: class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
      configurable: true,
    });
  });

  it('mostra o agregado real recebido por props', async () => {
    render(envolver(<MetabaseEmbed empresaId="e1" dados={dados} dashboardId={1} />));
    await waitFor(() => expect(screen.getByText('Fallback')).toBeTruthy());
    expect(screen.getByText('Headcount por Departamento')).toBeTruthy();
  });

  it('sem Metabase e sem agregado real, não inventa gráfico', async () => {
    render(envolver(<MetabaseEmbed empresaId="e1" dados={null} dashboardId={1} />));
    await waitFor(() => expect(screen.getByText('Fallback')).toBeTruthy());
    expect(screen.queryByText('Headcount por Departamento')).toBeNull();
    expect(screen.getByText(/sem dados de fallback/)).toBeTruthy();
  });

  it('repassa o empresaId para a Edge Function (escopo de tenant)', async () => {
    render(envolver(<MetabaseEmbed empresaId="empresa-x" dados={dados} dashboardId={2} />));
    await waitFor(() => expect(vi.mocked(fetch)).toHaveBeenCalled());
    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(JSON.parse(String(init?.body)).empresaId).toBe('empresa-x');
  });
});
