import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { formatCurrency } from '@/utils/format';

/** `toHaveTextContent` normaliza o espaço do DOM; o `Intl` usa NBSP. */
const brl = (n: number) => formatCurrency(n).replace(/\u00a0/g, ' ');

const mocks = vi.hoisted(() => ({ kpiBeneficiosCusto: vi.fn() }));

vi.mock('@/services/tabelas', () => ({
  viewsService: { kpiBeneficiosCusto: mocks.kpiBeneficiosCusto },
}));

import { CustoBeneficiosPorTipo } from '../CustoBeneficiosPorTipo';

function montar(children: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{children}</QueryClientProvider>);
}

const LINHAS = [
  {
    tipo: 'plano_saude',
    total_beneficios: 2,
    valor_total: 1000,
    custo_empresa: 700,
    custo_colaborador: 300,
    colaboradores_vinculados: 10,
  },
  {
    tipo: 'vale_transporte',
    total_beneficios: 1,
    valor_total: 400,
    custo_empresa: 376,
    custo_colaborador: 24,
    colaboradores_vinculados: 8,
  },
];

describe('CustoBeneficiosPorTipo', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra custo da empresa e coparticipação por tipo, com total', async () => {
    mocks.kpiBeneficiosCusto.mockResolvedValue(LINHAS);
    montar(<CustoBeneficiosPorTipo empresaId="emp-1" />);

    expect(await screen.findByText('Plano de saúde')).toBeInTheDocument();
    expect(screen.getByText('Vale transporte')).toBeInTheDocument();
    expect(mocks.kpiBeneficiosCusto).toHaveBeenCalledWith('emp-1');

    // Soma: empresa 700 + 376, coparticipação 300 + 24, valor 1000 + 400.
    const total = screen.getByTestId('custo-beneficios-total');
    expect(total).toHaveTextContent(brl(1076));
    expect(total).toHaveTextContent(brl(324));
    expect(total).toHaveTextContent(brl(1400));
  });

  it('sem empresa selecionada não consulta a view', () => {
    montar(<CustoBeneficiosPorTipo />);
    expect(mocks.kpiBeneficiosCusto).not.toHaveBeenCalled();
  });

  it('view vazia mostra aviso, não tabela', async () => {
    mocks.kpiBeneficiosCusto.mockResolvedValue([]);
    montar(<CustoBeneficiosPorTipo empresaId="emp-1" />);

    expect(await screen.findByText(/Nenhum benefício com custo registrado/)).toBeInTheDocument();
    expect(screen.queryByTestId('custo-beneficios-total')).not.toBeInTheDocument();
  });

  it('erro da view não derruba a aba', async () => {
    mocks.kpiBeneficiosCusto.mockRejectedValue(new Error('permissão negada'));
    montar(<CustoBeneficiosPorTipo empresaId="emp-1" />);

    await waitFor(() => expect(screen.getByText(/Não foi possível carregar o custo por tipo/)).toBeInTheDocument());
    expect(screen.getByTestId('custo-beneficios-tipo')).toBeInTheDocument();
  });

  it('tipo fora do mapa aparece legível, sem underscore', async () => {
    mocks.kpiBeneficiosCusto.mockResolvedValue([
      {
        tipo: 'gympass_corporativo',
        total_beneficios: 1,
        valor_total: 90,
        custo_empresa: 90,
        custo_colaborador: 0,
        colaboradores_vinculados: 3,
      },
    ]);
    montar(<CustoBeneficiosPorTipo empresaId="emp-1" />);
    expect(await screen.findByText('gympass corporativo')).toBeInTheDocument();
  });
});
