import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...rest }: { children?: import('react').ReactNode; [key: string]: unknown }) => (
      <div {...rest}>{children}</div>
    ),
  },
}));

const pendencias = {
  afastamentos: [] as { id: string; data_fim_prevista: string }[],
  asos: [] as { id: string; data_validade: string }[],
  isLoading: false,
  isError: false,
  janelaAfastamento: 7,
  janelaAso: 30,
};

vi.mock('@/hooks/useESocialPendencias', () => ({
  useESocialPendencias: () => pendencias,
}));

import { ESocialPendenciasCard } from '../esocial/ESocialPendenciasCard';

describe('ESocialPendenciasCard', () => {
  beforeEach(() => {
    pendencias.afastamentos = [];
    pendencias.asos = [];
    pendencias.isLoading = false;
    pendencias.isError = false;
  });

  it('mostra estado vazio quando nao ha pendencia', () => {
    render(<ESocialPendenciasCard stats={{ erros: 0, pendentes: 0 }} />);
    expect(screen.getByText('Nenhuma pendência no momento.')).toBeInTheDocument();
  });

  it('mostra erro quando a consulta falha', () => {
    pendencias.isError = true;
    render(<ESocialPendenciasCard />);
    expect(screen.getByText('Não foi possível carregar as pendências.')).toBeInTheDocument();
  });

  it('mostra skeleton durante o carregamento', () => {
    pendencias.isLoading = true;
    const { container } = render(<ESocialPendenciasCard />);
    expect(container.querySelectorAll('[data-slot="skeleton"], .animate-pulse').length).toBeGreaterThan(0);
  });

  it('aponta erro de transmissao vindo das estatisticas', () => {
    render(<ESocialPendenciasCard stats={{ erros: 3, pendentes: 0 }} />);
    expect(screen.getByText('Eventos com erro de transmissão')).toBeInTheDocument();
    expect(screen.getByText('REVISAR ERROS')).toBeInTheDocument();
  });

  it('aponta afastamento com retorno proximo', () => {
    pendencias.afastamentos = [{ id: 'a1', data_fim_prevista: '2026-12-15' }];
    render(<ESocialPendenciasCard stats={{ erros: 0, pendentes: 0 }} />);
    expect(screen.getByText('Retorno de afastamento próximo')).toBeInTheDocument();
    expect(screen.getByText('GERAR S-2230')).toBeInTheDocument();
  });

  it('aponta ASO a vencer', () => {
    pendencias.asos = [{ id: 's1', data_validade: '2027-01-05' }];
    render(<ESocialPendenciasCard stats={{ erros: 0, pendentes: 0 }} />);
    expect(screen.getByText('ASO a vencer')).toBeInTheDocument();
    expect(screen.getByText('PROGRAMAR S-2220')).toBeInTheDocument();
  });

  it('navega para a aba indicada ao clicar no CTA', () => {
    const onNavigate = vi.fn();
    pendencias.afastamentos = [{ id: 'a1', data_fim_prevista: '2026-12-15' }];
    render(<ESocialPendenciasCard stats={{ erros: 0, pendentes: 0 }} onNavigate={onNavigate} />);
    screen.getByText('GERAR S-2230').click();
    expect(onNavigate).toHaveBeenCalledWith('eventos');
  });
});
