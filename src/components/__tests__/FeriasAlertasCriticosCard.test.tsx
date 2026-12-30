import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/ferias/useAlertasCriticosFerias', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    useAlertasCriticosFerias: vi.fn(() => ({ data: [], isLoading: false, error: null })),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children?: ReactNode }) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: () => <div data-testid="skeleton" />,
}));

import { FeriasAlertasCriticosCard } from '../ferias/FeriasAlertasCriticosCard';
import { useAlertasCriticosFerias } from '@/hooks/ferias/useAlertasCriticosFerias';

const linhaDobra = {
  periodo_aquisitivo_id: 'pa-1',
  colaborador_id: 'col-1',
  empresa_id: 'emp-1',
  colaborador: 'Maria Souza',
  aquisitivo_inicio: '2022-01-01',
  aquisitivo_fim: '2022-12-31',
  data_limite_concessao: '2023-12-31',
  dias_direito: 30,
  em_dobra: true,
  perdeu_direito: false,
  dias_para_limite: -855,
  severidade: 'DOBRA_VENCIDA' as const,
};

function renderCard() {
  return render(
    <MemoryRouter>
      <FeriasAlertasCriticosCard />
    </MemoryRouter>
  );
}

describe('FeriasAlertasCriticosCard', () => {
  it('mostra o título com a referência do Art. 137 CLT', () => {
    renderCard();
    expect(screen.getByText(/Art\. 137 CLT/)).toBeInTheDocument();
  });

  it('mostra o estado vazio quando não há alertas', () => {
    renderCard();
    expect(screen.getByText(/Nenhum período aquisitivo em dobra/i)).toBeInTheDocument();
  });

  it('mostra skeleton enquanto carrega', () => {
    vi.mocked(useAlertasCriticosFerias).mockReturnValueOnce({
      data: undefined,
      isLoading: true,
      error: null,
    } as never);
    renderCard();
    expect(screen.getByTestId('skeleton')).toBeInTheDocument();
  });

  it('mostra mensagem de erro quando a consulta falha', () => {
    vi.mocked(useAlertasCriticosFerias).mockReturnValueOnce({
      data: undefined,
      isLoading: false,
      error: new Error('boom'),
    } as never);
    renderCard();
    expect(screen.getByText(/Falha ao carregar os alertas de dobra/i)).toBeInTheDocument();
  });

  it('lista o colaborador em dobra com dias vencidos e link para o cadastro', () => {
    vi.mocked(useAlertasCriticosFerias).mockReturnValueOnce({
      data: [linhaDobra],
      isLoading: false,
      error: null,
    } as never);
    renderCard();
    expect(screen.getByText('Em dobra — Art. 137')).toBeInTheDocument();
    expect(screen.getByText(/855 dia\(s\) vencido\(s\)/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Maria Souza' })).toHaveAttribute('href', '/colaboradores/col-1');
  });

  it('descreve o pagamento fora do prazo em dias de antecedência', () => {
    vi.mocked(useAlertasCriticosFerias).mockReturnValueOnce({
      data: [
        {
          ...linhaDobra,
          periodo_aquisitivo_id: null,
          aquisitivo_inicio: null,
          aquisitivo_fim: null,
          data_limite_concessao: null,
          em_dobra: false,
          dias_para_limite: 1,
          severidade: 'PAGAMENTO_ATRASADO_ART_145' as const,
        },
      ],
      isLoading: false,
      error: null,
    } as never);
    renderCard();
    expect(screen.getByText(/pago com 1 dia\(s\) de antecedência/)).toBeInTheDocument();
  });

  it('oferece o atalho para a programação de férias quando há alerta', () => {
    vi.mocked(useAlertasCriticosFerias).mockReturnValueOnce({
      data: [linhaDobra],
      isLoading: false,
      error: null,
    } as never);
    renderCard();
    expect(screen.getByText('Programar férias')).toBeInTheDocument();
  });
});
