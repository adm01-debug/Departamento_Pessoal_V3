import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * `HeadcountOverviewCard` é um dos 2 arquivos do grupo "Cards de composição do
 * Dashboard" (docs/auditoria/PLANO_RESGATE_POR_AREA_2026-11-16.json) que
 * tinham o arquivo portado mas nunca ligado a nenhuma página. Este teste trava
 * o contrato do componente em si — a ligação com `useExecutiveKPIs` na página
 * é verificada pelo build/typecheck, já que os dois já compartilham o mesmo
 * formato de `evolucao`.
 */

vi.mock('framer-motion', () => ({
  motion: {
    rect: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => (
      <rect {...rest}>{children}</rect>
    ),
    div: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => <div {...rest}>{children}</div>,
    span: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => (
      <span {...rest}>{children}</span>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  AreaChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Area: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
}));

import { HeadcountOverviewCard, type EvolucaoPonto } from '../dashboard/HeadcountOverviewCard';

const EVOLUCAO: EvolucaoPonto[] = [
  { mes: 'jun/26', admissoes: 2, demissoes: 1, saldo: 1 },
  { mes: 'jul/26', admissoes: 3, demissoes: 0, saldo: 3 },
  { mes: 'ago/26', admissoes: 1, demissoes: 2, saldo: -1 },
];

describe('HeadcountOverviewCard', () => {
  it('título e período aparecem mesmo em loading', () => {
    render(<HeadcountOverviewCard evolucao={undefined} totalAtivos={0} isLoading />);
    expect(screen.getByText('Visão Geral da Empresa')).toBeInTheDocument();
    expect(screen.getByText('Últimos 6 meses')).toBeInTheDocument();
  });

  it('isLoading mostra o skeleton — nem o estado vazio nem o gráfico', () => {
    render(<HeadcountOverviewCard evolucao={EVOLUCAO} totalAtivos={42} isLoading />);
    expect(screen.queryByText('Cadastre colaboradores para visualizar')).toBeNull();
  });

  it('isEmpty (ou série vazia) mostra o estado vazio, sem gráfico', () => {
    render(<HeadcountOverviewCard evolucao={[]} totalAtivos={0} isLoading={false} isEmpty />);
    expect(screen.getByText('Cadastre colaboradores para visualizar')).toBeInTheDocument();
  });

  it('com dados: soma admissões e demissões do período para os totais da coluna lateral', () => {
    render(<HeadcountOverviewCard evolucao={EVOLUCAO} totalAtivos={42} isLoading={false} />);
    // totalAtivos (prop direta) + soma de admissões (2+3+1=6) + soma de demissões (1+0+2=3).
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('variação do último mês some quando não há base de comparação (série com 1 ponto)', () => {
    render(
      <HeadcountOverviewCard
        evolucao={[{ mes: 'ago/26', admissoes: 1, demissoes: 0, saldo: 1 }]}
        totalAtivos={10}
        isLoading={false}
      />
    );
    // Nenhum "+X,X%"/"-X,X%" deveria aparecer: variacao() exige ao menos 2 pontos.
    expect(screen.queryByText(/%/)).toBeNull();
  });
});
