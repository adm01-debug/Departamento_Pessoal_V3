import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AfastamentoForm } from '../AfastamentoForm';

const { listarHistoricoRecente } = vi.hoisted(() => ({ listarHistoricoRecente: vi.fn() }));

// cmdk chama scrollIntoView, que o jsdom nao implementa.
Element.prototype.scrollIntoView = vi.fn();

vi.mock('@/services/afastamentoService', async (orig) => {
  const mod = (await orig()) as Record<string, unknown>;
  return {
    ...mod,
    afastamentoService: { ...(mod.afastamentoService as object), listarHistoricoRecente },
  };
});

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1', nome: 'Empresa' } }),
}));

vi.mock('@/hooks/useColaboradores', () => ({
  useColaboradores: () => ({
    colaboradores: [
      { id: 'colab-a', nome_completo: 'Alice' },
      { id: 'colab-b', nome_completo: 'Bruno' },
    ],
  }),
}));

vi.mock('@/hooks/useAfastamentos', () => ({
  useAfastamentos: () => ({
    criar: vi.fn(),
    atualizar: vi.fn(),
    configs: {},
    isCriando: false,
    isAtualizando: false,
  }),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const hist = (colaboradorId: string, dias: number) => ({
  id: `h-${dias}`,
  colaborador_id: colaboradorId,
  empresa_id: 'emp-1',
  data_inicio: '2026-01-01',
  dias_total: dias,
  cid: null,
});

const user = userEvent.setup();

async function selecionar(nome: string) {
  await user.keyboard('{Escape}');
  await user.click(document.body);
  await user.click(screen.getAllByRole('combobox')[0]);
  await waitFor(() => expect(document.body.textContent).toContain(nome));
  await user.click(screen.getByText(nome));
}

describe('AfastamentoForm — HK-12 histórico sem corrida', () => {
  beforeEach(() => listarHistoricoRecente.mockReset());

  it('a resposta lenta do colaborador anterior não sobrescreve o histórico do atual', async () => {
    let resolverAlice: (v: unknown) => void = () => {};
    listarHistoricoRecente.mockImplementation((id: string) => {
      if (id === 'colab-a') return new Promise((r) => (resolverAlice = r));
      return Promise.resolve([hist('colab-b', 33)]);
    });

    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <AfastamentoForm onSuccess={() => {}} />
      </QueryClientProvider>
    );

    await selecionar('Alice');
    await waitFor(() => expect(listarHistoricoRecente).toHaveBeenCalledWith('colab-a', 'emp-1'));

    await selecionar('Bruno');
    await waitFor(() => expect(screen.getByText(/33 dias/)).toBeInTheDocument());

    // A promessa antiga resolve DEPOIS e não pode pintar a tela
    resolverAlice([hist('colab-a', 99)]);
    await new Promise((r) => setTimeout(r, 100));
    expect(screen.queryByText(/99 dias/)).not.toBeInTheDocument();
    expect(screen.getByText(/33 dias/)).toBeInTheDocument();
  });
});
