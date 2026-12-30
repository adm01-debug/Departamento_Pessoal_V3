import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DecimoTerceiroPagoField } from '../DecimoTerceiroPagoField';
import { pagoDaResposta, respostaDoPago, type Resposta13 } from '../decimoTerceiroPago';

const ler = vi.hoisted(() => vi.fn());
vi.mock('@/services/decimoTerceiroPagoService', () => ({ lerDecimoTerceiroPago: ler }));

const montar = (resposta: Resposta13 | null = null) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DecimoTerceiroPagoField ano={2026} empresaId="e1" colaboradorId="p1" resposta={resposta} onResposta={vi.fn()} />
    </QueryClientProvider>
  );

describe('13º já pago', () => {
  it('sem registro na folha, pede a resposta e avisa que não calcula sem ela', async () => {
    ler.mockResolvedValue(null);
    montar();
    expect(await screen.findByText(/Não há 13º de 2026 pago registrado/)).toBeInTheDocument();
    expect(screen.getByText('Escolha antes de calcular')).toBeInTheDocument();
  });

  it('com registro, já vem respondido e diz de onde leu', async () => {
    ler.mockResolvedValue({ primeira: 1800, segunda: 1800, origem: ['2ª parcela, folha de 12/2026: R$ 3.600,00'] });
    montar();
    expect(await screen.findByText(/Lido da folha: 2ª parcela, folha de 12\/2026/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Pago até novembro/)).toHaveDisplayValue(/1\.800,00/);
    expect(screen.getByLabelText(/Pago em dezembro/)).toHaveDisplayValue(/1\.800,00/);
  });

  it('registro que não fecha sozinho não responde pelo RH', async () => {
    ler.mockResolvedValue({ primeira: 0, segunda: 1800, origem: ['2ª parcela'], aConferir: 'Não tem a 1ª.' });
    montar();
    expect(await screen.findByText(/Não tem a 1ª\. Confira e informe aqui/)).toBeInTheDocument();
    expect(screen.getByText('Escolha antes de calcular')).toBeInTheDocument();
  });

  it('erro de leitura aparece, e não vira "nada pago"', async () => {
    ler.mockRejectedValue(new Error('fora do ar'));
    montar();
    expect(await screen.findByText(/Não foi possível ler a folha de 13º/)).toBeInTheDocument();
    expect(screen.getByText('Escolha antes de calcular')).toBeInTheDocument();
  });

  it('resposta diferente da folha avisa, em vez de ficar calada', async () => {
    ler.mockResolvedValue({ primeira: 1800, segunda: 1800, origem: ['2ª parcela, folha de 12/2026: R$ 3.600,00'] });
    montar({ situacao: 'nada' });
    expect(await screen.findByText(/Diferente do que a folha registrou: 2ª parcela/)).toBeInTheDocument();
  });

  it('só resposta completa vai para o cálculo', () => {
    expect(pagoDaResposta({ situacao: '' })).toBeUndefined();
    expect(pagoDaResposta({ situacao: 'primeira' })).toBeUndefined();
    expect(pagoDaResposta({ situacao: 'nada', primeira: 500 })).toEqual({ primeira: 0, segunda: 0 });
    expect(pagoDaResposta({ situacao: 'duas', segunda: 1800 })).toBeUndefined();
    expect(pagoDaResposta({ situacao: 'duas', primeira: 0, segunda: 3600 })).toEqual({ primeira: 0, segunda: 3600 });
    expect(pagoDaResposta({ situacao: 'duas', primeira: 1800, segunda: 1800 })).toEqual({
      primeira: 1800,
      segunda: 1800,
    });
    expect(respostaDoPago({ primeira: 0, segunda: 0 })).toEqual({ situacao: 'nada' });
    expect(respostaDoPago(null)).toEqual({ situacao: '' });
  });
});
