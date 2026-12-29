import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { from, rpc } = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from, rpc } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { toast } from 'sonner';
import { FeriasSemAprovacaoAviso } from '../FeriasSemAprovacaoAviso';
import { LiquidoNegativoCard } from '../LiquidoNegativoCard';

const tela = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
beforeEach(() => vi.clearAllMocks());

describe('FeriasSemAprovacaoAviso', () => {
  const responder = (resposta: unknown) => {
    const q = {
      select: vi.fn(() => q),
      eq: vi.fn(() => q),
      in: vi.fn(() => q),
      gte: vi.fn(() => q),
      lte: vi.fn(() => Promise.resolve(resposta)),
    };
    from.mockReturnValue(q);
    return q;
  };
  const pedido = (nome: string, cancelado = false) => ({
    id: nome,
    data_inicio: '2027-02-10',
    data_fim: '2027-02-23',
    cancelado,
    colaborador: { nome_completo: nome },
  });

  it('mostra quem pediu e as datas, e leva para Férias', async () => {
    const q = responder({ data: [pedido('Pessoa Um'), pedido('Pessoa Dois', true)], error: null });
    tela(<FeriasSemAprovacaoAviso empresaId="e1" competencia="2027-02" />);
    expect(await screen.findByText('Férias sem aprovação neste mês (1)')).toBeInTheDocument();
    expect(screen.getByText('Pessoa Um')).toBeInTheDocument();
    expect(screen.getByText(/10\/02\/2027 a 23\/02\/2027/)).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/ferias');
    // Fevereiro: férias que tocam o mês, do dia 1º ao 28.
    expect(q.gte).toHaveBeenCalledWith('data_fim', '2027-02-01');
    expect(q.lte).toHaveBeenCalledWith('data_inicio', '2027-02-28');
  });

  it('falha de leitura não passa por "nenhum pedido"', async () => {
    responder({ data: null, error: new Error('x') });
    tela(<FeriasSemAprovacaoAviso empresaId="e1" competencia="2027-02" />);
    expect(await screen.findByText(/Não foi possível conferir/)).toBeInTheDocument();
  });
});

describe('LiquidoNegativoCard', () => {
  const pessoa = {
    colaborador_id: 'c1',
    nome: 'Pessoa Um',
    valor_liquido: -812,
    causas: [{ descricao: 'Pensão Alimentícia', valor: 900 }],
    decisao: null,
    decidido_em: null,
  };

  it('mostra quem, quanto e a causa, e registra a decisão', async () => {
    rpc.mockResolvedValue({ data: [pessoa], error: null });
    tela(<LiquidoNegativoCard folhaId="f1" quantos={1} />);
    expect(await screen.findByText('Pessoa Um')).toBeInTheDocument();
    expect(screen.getByText(/Descontos: Pensão Alimentícia R\$\s900,00/)).toBeInTheDocument();
    const botao = screen.getByRole('button', { name: 'Registrar decisão' });
    fireEvent.change(screen.getByLabelText('O que foi decidido'), { target: { value: 'curto' } });
    expect(botao).toBeDisabled();
    fireEvent.change(screen.getByLabelText('O que foi decidido'), { target: { value: 'Tratar com a pessoa' } });
    fireEvent.click(botao);
    await waitFor(() =>
      expect(rpc).toHaveBeenCalledWith('registrar_liquido_negativo', {
        p_folha_id: 'f1',
        p_colaborador_id: 'c1',
        p_decisao: 'Tratar com a pessoa',
      })
    );
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Decisão registrada.'));
  });

  it('já decidido mostra a decisão e não pede outra', async () => {
    rpc.mockResolvedValue({ data: [{ ...pessoa, decisao: 'Combinado com a pessoa' }], error: null });
    tela(<LiquidoNegativoCard folhaId="f1" quantos={1} />);
    expect(await screen.findByText('Combinado com a pessoa')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('sem ninguém negativo nem consulta o banco; com erro, avisa que a folha não fecha', async () => {
    const { container } = tela(<LiquidoNegativoCard folhaId="f1" quantos={0} />);
    expect(container).toBeEmptyDOMElement();
    expect(rpc).not.toHaveBeenCalled();
    rpc.mockResolvedValue({ data: null, error: new Error('x') });
    tela(<LiquidoNegativoCard folhaId="f1" quantos={2} />);
    expect(await screen.findByText(/A folha não fecha enquanto/)).toBeInTheDocument();
  });
});
