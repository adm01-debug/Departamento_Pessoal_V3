import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
const aviso = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/contexts', () => ({ useAuth: () => ({ isAdmin: false, hasRole: (p: string) => p === 'gestor' }) }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('sonner', () => ({ toast: aviso }));

import { PedidosDaEquipe } from '../PedidosDaEquipe';

const LISTA = [
  {
    tipo: 'programacao_ferias',
    pedido_id: 'p1',
    nome_completo: 'Ana Fictícia',
    data: '2027-03-01',
    detalhe: '20 dias em 03/2027',
  },
  {
    tipo: 'ajuste_ponto',
    pedido_id: 'p2',
    nome_completo: 'Beto Fictício',
    data: '2026-12-10',
    detalhe: 'entrada: incluir 08:00',
  },
  { tipo: 'hora_extra', pedido_id: 'p3', nome_completo: 'Beto Fictício', data: '2026-12-11', detalhe: '1,5 h' },
];
let decisao: { data: unknown; error: unknown };

const abrir = (tipos: Parameters<typeof PedidosDaEquipe>[0]['tipos']) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PedidosDaEquipe tipos={tipos} titulo="Para você decidir" />
    </QueryClientProvider>
  );
const decisoes = () => rpc.mock.calls.filter(([nome]) => nome === 'decidir_pedido_da_equipe').map(([, args]) => args);

describe('PedidosDaEquipe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    decisao = { data: null, error: null };
    rpc.mockImplementation(async (nome: string) =>
      nome === 'pedidos_da_equipe' ? { data: LISTA, error: null } : decisao
    );
  });

  it('na tela de ponto mostra ajuste e hora extra, com o dia, e não as férias', async () => {
    abrir(['ajuste_ponto', 'hora_extra']);
    expect(await screen.findByText('10/12/2026, ajuste de ponto: entrada: incluir 08:00')).toBeInTheDocument();
    expect(screen.getByText('11/12/2026, hora extra: 1,5 h')).toBeInTheDocument();
    expect(screen.queryByText('Ana Fictícia')).not.toBeInTheDocument();
  });

  it('aprova a programação de férias', async () => {
    abrir(['programacao_ferias']);
    fireEvent.click(await screen.findByRole('button', { name: 'Aprovar programação de férias de Ana Fictícia' }));
    await waitFor(() => expect(aviso.success).toHaveBeenCalled());
    expect(decisoes()).toEqual([{ p_tipo: 'programacao_ferias', p_id: 'p1', p_aprovar: true, p_motivo: undefined }]);
  });

  it('recusa com motivo, e diz a resposta do banco quando ele não aceita', async () => {
    decisao = {
      data: null,
      error: { code: '42501', message: 'Este pedido não espera a sua decisão. Atualize a lista.' },
    };
    abrir(['hora_extra']);
    fireEvent.click(await screen.findByRole('button', { name: 'Recusar hora extra de Beto Fictício' }));
    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Semana do inventário' } });
    fireEvent.click(screen.getByRole('button', { name: 'Recusar pedido' }));
    await waitFor(() =>
      expect(aviso.error).toHaveBeenCalledWith('Este pedido não espera a sua decisão. Atualize a lista.')
    );
    expect(decisoes()).toEqual([
      { p_tipo: 'hora_extra', p_id: 'p3', p_aprovar: false, p_motivo: 'Semana do inventário' },
    ]);
  });
});
