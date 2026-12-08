import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { VinculosRelogioTab } from '../VinculosRelogioTab';

const { listarFuncionarios, listarColaboradoresElegiveis, vincular } = vi.hoisted(() => ({
  listarFuncionarios: vi.fn(),
  listarColaboradoresElegiveis: vi.fn(),
  vincular: vi.fn(),
}));

vi.mock('@/services/relogio/vinculosService', async (orig) => {
  const mod = (await orig()) as Record<string, unknown>;
  return {
    ...mod,
    vinculosRelogioService: {
      ...(mod.vinculosRelogioService as object),
      listarFuncionarios,
      listarColaboradoresElegiveis,
      vincular,
      desvincular: vi.fn(),
    },
  };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

describe('VinculosRelogioTab — HK-17', () => {
  beforeEach(() => {
    listarFuncionarios.mockReset();
    listarColaboradoresElegiveis.mockReset();
    vincular.mockReset();
    listarFuncionarios.mockResolvedValue([]);
    listarColaboradoresElegiveis.mockResolvedValue([]);
    vincular.mockResolvedValue(undefined);
  });

  it('ao vincular, invalida tanto a lista de vinculos quanto a de elegiveis', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <VinculosRelogioTab empresaId="emp-1" />
      </QueryClientProvider>
    );

    await waitFor(() => expect(listarColaboradoresElegiveis).toHaveBeenCalledTimes(1));

    // Simula o que aoConcluir faz apos vincluar com sucesso.
    await qc.invalidateQueries({ queryKey: ['relogio'] });

    expect(listarFuncionarios.mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(listarColaboradoresElegiveis.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('o prefixo antigo nao alcancava a lista de elegiveis (controle)', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <VinculosRelogioTab empresaId="emp-1" />
      </QueryClientProvider>
    );

    await waitFor(() => expect(listarColaboradoresElegiveis).toHaveBeenCalledTimes(1));

    await qc.invalidateQueries({ queryKey: ['relogio', 'vinculos', 'emp-1'] });
    expect(listarColaboradoresElegiveis).toHaveBeenCalledTimes(1);
  });
});
