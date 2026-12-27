import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { from, insert, update, eqUpdate } = vi.hoisted(() => {
  const eqUpdate = vi.fn().mockResolvedValue({ error: null });
  return {
    from: vi.fn(),
    insert: vi.fn().mockResolvedValue({ error: null }),
    update: vi.fn(() => ({ eq: eqUpdate })),
    eqUpdate,
  };
});
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// O campo de data do sistema é um calendário próprio, com teste dele.
vi.mock('@/components/ui/input', () => ({ Input: (p: React.ComponentProps<'input'>) => <input {...p} /> }));

import { DivisorHoraCard } from '../DivisorHoraCard';

const abrir = (linhas: unknown[]) => {
  const q = {
    select: () => q,
    eq: () => q,
    order: () => Promise.resolve({ data: linhas, error: null }),
    insert,
    update,
  };
  from.mockReturnValue(q);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DivisorHoraCard />
    </QueryClientProvider>
  );
};
const linha = { id: 'p1', vigencia_inicio: '2024-01-01', valor_fixo: 220 };
const preencher = (data: string, horas: string) => {
  fireEvent.change(screen.getByLabelText('A partir de'), { target: { value: data } });
  fireEvent.change(screen.getByLabelText('Horas do mês'), { target: { value: horas } });
};

describe('DivisorHoraCard', () => {
  beforeEach(() => vi.clearAllMocks());

  it('não aparece enquanto o banco não tem o parâmetro', async () => {
    const { container } = abrir([]);
    await waitFor(() => expect(from).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it('data nova cria outra linha; a antiga continua valendo antes dela', async () => {
    abrir([linha]);
    expect(await screen.findByText('220 horas')).toBeInTheDocument();
    preencher('2026-12-16', '210');
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ tipo: 'divisor_hora', vigencia_inicio: '2026-12-16', valor_fixo: 210 })
      )
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('mesma data corrige a linha que já existe', async () => {
    abrir([linha]);
    await screen.findByText('220 horas');
    preencher('2024-01-01', '200');
    fireEvent.click(screen.getByRole('button', { name: /salvar/i }));
    await waitFor(() => expect(eqUpdate).toHaveBeenCalledWith('id', 'p1'));
    expect(insert).not.toHaveBeenCalled();
  });

  it.each(['', '149', '221'])('não deixa salvar com %s horas', async (horas) => {
    abrir([linha]);
    await screen.findByText('220 horas');
    preencher('2026-12-16', horas);
    expect(screen.getByRole('button', { name: /salvar/i })).toBeDisabled();
  });
});
