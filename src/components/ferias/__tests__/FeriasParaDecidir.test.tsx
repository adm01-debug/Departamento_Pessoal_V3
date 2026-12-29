import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
const aviso = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('sonner', () => ({ toast: aviso }));

import { FeriasParaDecidir } from '../FeriasParaDecidir';

const PEDIDO = {
  ferias_id: 'f1',
  nome_completo: 'Ana Fictícia',
  data_inicio: '2027-03-01',
  data_fim: '2027-03-14',
  dias: 14,
  saldo_basta: true,
};
let lista: { data: unknown; error: unknown };
let decisao: { data: unknown; error: unknown };

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeriasParaDecidir />
    </QueryClientProvider>
  );
const decisoes = () => rpc.mock.calls.filter(([nome]) => nome === 'decidir_ferias_da_equipe').map(([, args]) => args);

describe('FeriasParaDecidir', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lista = { data: [PEDIDO], error: null };
    decisao = { data: null, error: null };
    rpc.mockImplementation(async (nome: string) => (nome === 'decidir_ferias_da_equipe' ? decisao : lista));
  });

  it('mostra nome, datas, dias e se o saldo cobre, sem o número', async () => {
    lista = { data: [PEDIDO, { ...PEDIDO, ferias_id: 'f2', saldo_basta: false }], error: null };
    abrir();
    expect(await screen.findAllByText('Ana Fictícia')).toHaveLength(2);
    expect(screen.getByText('01/03/2027 até 14/03/2027, 14 dias. O saldo cobre o pedido')).toBeInTheDocument();
    expect(screen.getByText('01/03/2027 até 14/03/2027, 14 dias. O saldo não cobre o pedido')).toBeInTheDocument();
  });

  it('aprova com um clique', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Aprovar férias de Ana Fictícia' }));
    await waitFor(() => expect(aviso.success).toHaveBeenCalled());
    expect(decisoes()).toEqual([{ p_ferias_id: 'f1', p_aprovar: true, p_motivo: undefined }]);
  });

  it('só recusa com motivo, e manda o motivo sem espaços sobrando', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Recusar férias de Ana Fictícia' }));
    const confirmar = screen.getByRole('button', { name: 'Recusar pedido' });
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: '   curto      ' } });
    expect(confirmar).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: ' Semana do inventário ' } });
    fireEvent.click(confirmar);
    await waitFor(() => expect(screen.queryByLabelText('Motivo')).not.toBeInTheDocument());
    expect(decisoes()).toEqual([{ p_ferias_id: 'f1', p_aprovar: false, p_motivo: 'Semana do inventário' }]);
  });

  it('se o banco recusa, avisa, guarda o motivo escrito e relê a lista', async () => {
    decisao = { data: null, error: { code: '22023', message: 'Este pedido já foi decidido. Atualize a lista.' } };
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Recusar férias de Ana Fictícia' }));
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Semana do inventário' } });
    fireEvent.click(screen.getByRole('button', { name: 'Recusar pedido' }));
    await waitFor(() => expect(aviso.error).toHaveBeenCalled());
    expect(aviso.success).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Motivo')).toHaveValue('Semana do inventário');
    await waitFor(() => expect(rpc.mock.calls.filter(([n]) => n === 'ferias_para_o_gestor_decidir').length).toBe(2));
  });

  it('lista vazia e lista que não chegou são coisas diferentes', async () => {
    lista = { data: [], error: null };
    const { unmount } = abrir();
    expect(await screen.findByText('Nenhum pedido esperando a sua decisão.')).toBeInTheDocument();
    unmount();
    lista = { data: null, error: { message: 'fora' } };
    abrir();
    expect(await screen.findByText('Não foi possível carregar os pedidos')).toBeInTheDocument();
  });
});
