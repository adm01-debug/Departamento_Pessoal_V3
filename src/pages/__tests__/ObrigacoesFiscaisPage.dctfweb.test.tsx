import { describe, it, expect, vi, beforeEach, beforeAll } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ObrigacoesFiscaisPage from '@/pages/ObrigacoesFiscaisPage';
import { edgeFunctionsService } from '@/services/edgeFunctionsService';

// Radix Select depende de APIs de ponteiro que o jsdom não implementa.
beforeAll(() => {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => undefined,
  });
});

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() } }));
vi.mock('@/hooks', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { gerarGuias: vi.fn(), gerarGuiaFgtsDigital: vi.fn(), gerarDctfWeb: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const chain: Record<string, unknown> = {};
      for (const m of ['select', 'eq', 'order', 'insert', 'update']) chain[m] = () => chain;
      chain.maybeSingle = () => Promise.resolve({ data: null, error: null });
      chain.then = (resolve: (v: unknown) => unknown) => {
        const byTable = (globalThis as { __rowsByTable?: Record<string, unknown[]> }).__rowsByTable;
        return resolve({ data: byTable?.[tabela] ?? [], error: null });
      };
      return chain;
    },
  },
}));

const gerarDctfWeb = vi.mocked(edgeFunctionsService.gerarDctfWeb);

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <ObrigacoesFiscaisPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('ObrigacoesFiscaisPage — aba DCTFWeb (edge dctfweb)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete (globalThis as { __rowsByTable?: Record<string, unknown[]> }).__rowsByTable;
    gerarDctfWeb.mockResolvedValue({ success: true, id: 'decl-1' });
  });

  it('abre o formulário de geração pela aba DCTFWeb', async () => {
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: /DCTFWeb/i }));
    await user.click(screen.getByTestId('abrir-gerar-dctf'));
    expect(await screen.findByRole('dialog')).toHaveTextContent('Gerar DCTFWeb');
  });

  it('gera a declaração da competência selecionada chamando a edge', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-11-15T12:00:00Z'));
    try {
      renderPage();
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      // A competência de abertura é o mês seguinte (12/2026) e seria futura
      // para a edge; a tela precisa mandar a que o usuário escolher.
      await user.click(screen.getAllByRole('combobox')[0]);
      await user.click(await screen.findByText('11/2026'));
      await user.click(await screen.findByRole('tab', { name: /DCTFWeb/i }));
      await user.click(screen.getByTestId('abrir-gerar-dctf'));

      await user.type(screen.getByLabelText('Código', { selector: '#dctf-codigo-0' }), '1162');
      await user.type(screen.getByLabelText('Descrição', { selector: '#dctf-descricao-0' }), 'INSS patronal');
      await user.type(screen.getByLabelText('Valor (R$)', { selector: '#dctf-valor-0' }), '150.50');
      await user.click(screen.getByRole('button', { name: 'Gerar DCTFWeb' }));

      await waitFor(() =>
        expect(gerarDctfWeb).toHaveBeenCalledWith(expect.objectContaining({ competencia: '2026-11' }))
      );
      expect(gerarDctfWeb.mock.calls[0][0].debitos).toEqual([
        { codigoReceita: '1162', descricao: 'INSS patronal', valorCentavos: 15050 },
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('lista as declarações lidas de dctfweb_declaracoes', async () => {
    (globalThis as { __rowsByTable?: Record<string, unknown[]> }).__rowsByTable = {
      dctfweb_declaracoes: [{ id: 'd-1', competencia: '2026-10', status: 'gerada', total_debitos: 150.5 }],
    };
    renderPage();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('tab', { name: /DCTFWeb/i }));
    await waitFor(() => expect(screen.getByText('2026-10')).toBeInTheDocument());
  });
});
