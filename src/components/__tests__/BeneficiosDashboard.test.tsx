import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => <div {...rest}>{children}</div>,
  },
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Pie: () => null,
  Bar: () => null,
  Cell: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  Legend: () => null,
}));

import { BeneficiosDashboard } from '../beneficios/BeneficiosDashboard';
import type { BeneficioComAdesao } from '../beneficios/BeneficiosDashboard';

const BENEFICIOS = [
  { nome: 'Plano de Saúde', tipo: 'saude', valor: 400, beneficios_colaboradores: [{ count: 5 }] },
  { nome: 'Vale Alimentação', tipo: 'alimentacao', valor: 600, beneficios_colaboradores: [{ count: 10 }] },
] as unknown as BeneficioComAdesao[];

describe('BeneficiosDashboard', () => {
  it('renders Investimento Total label', () => {
    render(<BeneficiosDashboard beneficios={BENEFICIOS} />);
    expect(screen.getByText('Investimento Total')).toBeInTheDocument();
  });

  it('renders Total de Adesões label', () => {
    render(<BeneficiosDashboard beneficios={BENEFICIOS} />);
    expect(screen.getByText('Total de Adesões')).toBeInTheDocument();
  });

  it('renders Benefícios Ativos label', () => {
    render(<BeneficiosDashboard beneficios={BENEFICIOS} />);
    expect(screen.getByText('Benefícios Ativos')).toBeInTheDocument();
  });

  it('renders Ticket Médio label', () => {
    render(<BeneficiosDashboard beneficios={BENEFICIOS} />);
    expect(screen.getByText('Ticket Médio')).toBeInTheDocument();
  });

  it('renders beneficios count', () => {
    render(<BeneficiosDashboard beneficios={BENEFICIOS} />);
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('soma custo e adesões pela chave do embed do banco', () => {
    render(<BeneficiosDashboard beneficios={BENEFICIOS} />);
    // 5 × R$ 400 + 10 × R$ 600. Com a chave errada os KPIs vinham zerados.
    expect(screen.getByText(/8\.000,00/)).toBeInTheDocument();
    expect(screen.getByText('15')).toBeInTheDocument();
  });

  it('renders without crash when empty', () => {
    render(<BeneficiosDashboard beneficios={[]} />);
    expect(screen.getByText('Investimento Total')).toBeInTheDocument();
  });
});
