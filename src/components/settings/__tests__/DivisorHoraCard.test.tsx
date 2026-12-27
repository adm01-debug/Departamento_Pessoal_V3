import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { from, rpc, sessao } = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
  sessao: { user: { roles: ['admin'] as string[] }, isAdmin: true },
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from, rpc } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => sessao }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// O campo de data do sistema é um calendário próprio, com teste dele.
vi.mock('@/components/ui/input', () => ({ Input: (p: React.ComponentProps<'input'>) => <input {...p} /> }));

import { toast } from 'sonner';
import type { DivisorPorData } from '@/calculators/tabelas';
import { DivisorHoraCard } from '../DivisorHoraCard';

const LINHAS = [
  { vigencia_inicio: '1988-10-05', valor_fixo: 220 },
  { vigencia_inicio: '2026-12-16', valor_fixo: 210 },
];
const entrar = (papel: string) => Object.assign(sessao, { user: { roles: [papel] }, isAdmin: papel === 'admin' });
const abrir = (competencia: string, usados?: DivisorPorData[], linhas: unknown[] = LINHAS) => {
  const q = { select: () => q, eq: () => q, then: (ok: (r: unknown) => unknown) => ok({ data: linhas, error: null }) };
  from.mockReturnValue(q);
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DivisorHoraCard competencia={competencia} usados={usados} />
    </QueryClientProvider>
  );
};
const preencher = (horas: string, motivo: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Mudar' }));
  fireEvent.change(screen.getByLabelText('A partir de'), { target: { value: '2026-12-16' } });
  fireEvent.change(screen.getByLabelText('Horas do mês'), { target: { value: horas } });
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: motivo } });
};

describe('DivisorHoraCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rpc.mockResolvedValue({ data: 'id', error: null });
    entrar('admin');
  });

  it('dezembro de 2026 mostra os dois divisores e a data de cada um', async () => {
    abrir('2026-12');
    expect(await screen.findByText('salário ÷ 220, desde 05/10/1988')).toBeInTheDocument();
    expect(screen.getByText('salário ÷ 210, desde 16/12/2026')).toBeInTheDocument();
    expect(screen.getByText('Será usado no cálculo desta folha:')).toBeInTheDocument();
  });

  it('folha calculada mostra o que foi gravado nela, não o cadastro de hoje', async () => {
    abrir('2027-01', [{ de: '1988-10-05', horas: 220 }]);
    expect(await screen.findByText('Usado no cálculo desta folha:')).toBeInTheDocument();
    expect(screen.getByText('salário ÷ 220, desde 05/10/1988')).toBeInTheDocument();
    expect(screen.queryByText(/210/)).not.toBeInTheDocument();
  });

  it('sem linha no banco mostra a tabela legal', async () => {
    abrir('2027-01', undefined, []);
    expect(await screen.findByText('salário ÷ 210, desde 16/12/2026')).toBeInTheDocument();
  });

  it.each(['admin', 'rh'])('%s muda pela função do banco, com motivo', async (papel) => {
    entrar(papel);
    abrir('2027-01');
    await screen.findByText(/210/);
    preencher('200', 'Orientação do contador');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith('definir_divisor_hora', {
        p_a_partir_de: '2026-12-16',
        p_horas: 200,
        p_motivo: 'Orientação do contador',
      })
    );
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        'Divisor da hora atualizado. Recalcule a folha aberta para usar o valor novo.'
      )
    );
  });

  it.each(['gestor', 'user'])('%s vê, mas não muda', async (papel) => {
    entrar(papel);
    abrir('2027-01');
    expect(await screen.findByText(/210/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mudar' })).not.toBeInTheDocument();
  });

  it.each([
    ['149', 'Orientação do contador'],
    ['221', 'Orientação do contador'],
    ['210', 'curto'],
  ])('não salva com %s horas e motivo "%s"', async (horas, motivo) => {
    abrir('2027-01');
    await screen.findByText(/210/);
    preencher(horas, motivo);
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  it('recusa do banco aparece como erro', async () => {
    rpc.mockResolvedValue({ data: null, error: new Error('Só administrador ou RH de todas as empresas') });
    abrir('2027-01');
    await screen.findByText(/210/);
    preencher('200', 'Orientação do contador');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/.+/)));
    expect(toast.success).not.toHaveBeenCalled();
  });
});
