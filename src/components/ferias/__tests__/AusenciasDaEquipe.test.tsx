import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const banco = vi.hoisted(() => ({ from: vi.fn(), lte: vi.fn(), or: vi.fn(), order: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => {
  const cadeia: Record<string, unknown> = {};
  cadeia.select = () => cadeia;
  cadeia.eq = () => cadeia;
  cadeia.lte = (...a: unknown[]) => (banco.lte(...a), cadeia);
  cadeia.or = (...a: unknown[]) => (banco.or(...a), cadeia);
  cadeia.order = () => banco.order();
  return { supabase: { from: (t: string) => (banco.from(t), cadeia) } };
});
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));

import { AusenciasDaEquipe } from '../AusenciasDaEquipe';

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AusenciasDaEquipe />
    </QueryClientProvider>
  );

describe('AusenciasDaEquipe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    banco.order.mockResolvedValue({ data: [], error: null });
  });

  it('mostra nome e datas, e o afastamento sem fim previsto', async () => {
    banco.order.mockResolvedValue({
      data: [
        { colaborador_id: 'c1', nome_completo: 'Ana Fictícia', data_inicio: '2027-03-01', data_fim: '2027-03-10' },
        { colaborador_id: 'c2', nome_completo: 'Beto Fictício', data_inicio: '2027-03-05', data_fim: null },
      ],
      error: null,
    });
    abrir();
    expect(await screen.findByText('Ana Fictícia')).toBeInTheDocument();
    expect(screen.getByText('01/03/2027 até 10/03/2027')).toBeInTheDocument();
    expect(screen.getByText('Desde 05/03/2027')).toBeInTheDocument();
    expect(banco.from).toHaveBeenCalledWith('ausencias_da_equipe');
  });

  it('trocar o mês busca o mês novo', async () => {
    abrir();
    expect(await screen.findByText('Ninguém da equipe está fora neste mês.')).toBeInTheDocument();
    const antes = banco.lte.mock.calls[0][1];
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }));
    await waitFor(() => expect(banco.lte.mock.calls.at(-1)?.[1]).not.toBe(antes));
  });

  it('erro não vira lista vazia', async () => {
    banco.order.mockResolvedValue({ data: null, error: new Error('x') });
    abrir();
    expect(await screen.findByText('Não foi possível carregar as ausências')).toBeInTheDocument();
    expect(screen.queryByText('Ninguém da equipe está fora neste mês.')).not.toBeInTheDocument();
  });
});
