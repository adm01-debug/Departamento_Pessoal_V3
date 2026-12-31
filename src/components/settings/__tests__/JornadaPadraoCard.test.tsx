import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { from, rpc, sessao } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  sessao: { user: { roles: ['rh'] as string[] }, isAdmin: false },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from, rpc } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => sessao }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// O campo de data do sistema é um calendário próprio, com teste dele.
vi.mock('@/components/ui/input', () => ({ Input: (p: React.ComponentProps<'input'>) => <input {...p} /> }));

import { JornadaPadraoCard } from '../JornadaPadraoCard';

const abrir = (linhas: unknown[]) => {
  const q = { select: () => q, eq: () => q, then: (ok: (r: unknown) => unknown) => ok({ data: linhas, error: null }) };
  from.mockReturnValue(q);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <JornadaPadraoCard />
    </QueryClientProvider>
  );
};

describe('JornadaPadraoCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpc.mockResolvedValue({ data: null, error: null });
    sessao.user.roles = ['rh'];
  });

  it('sem linha no banco mostra 44 horas; com linha, as duas datas', async () => {
    abrir([]).unmount();
    abrir([{ vigencia_inicio: '2027-02-01', valor_fixo: 42 }]);
    expect(await screen.findByText('44 horas por semana, desde 05/10/1988')).toBeInTheDocument();
    expect(screen.getByText('42 horas por semana, desde 01/02/2027')).toBeInTheDocument();
  });

  it('muda pela função do banco, com motivo; acima de 44 não salva', async () => {
    abrir([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Mudar' }));
    const preencher = (rotulo: string, value: string) =>
      fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
    preencher('A partir de', '2027-02-01');
    preencher('Motivo', 'Orientação do contador');
    preencher('Horas por semana', '45');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    preencher('Horas por semana', '42');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith('definir_jornada_padrao', {
        p_a_partir_de: '2027-02-01',
        p_horas: 42,
        p_motivo: 'Orientação do contador',
      })
    );
  });

  it('gestor vê, mas não muda', async () => {
    sessao.user.roles = ['gestor'];
    abrir([]);
    expect(await screen.findByText(/44 horas/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mudar' })).not.toBeInTheDocument();
  });
});
