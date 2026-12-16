import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  PieChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Pie: () => null,
  Cell: () => null,
}));

import { SSTExamesTab } from '../sst/SSTExamesTab';

const DEFAULT_PROPS = {
  asos: [],
  porTipo: [{ name: 'Admissional', value: 5 }],
  porDepartamento: [{ name: 'TI', value: 3 }],
  isLoading: false,
};

<<<<<<< HEAD
/** Data pura (`YYYY-MM-DD`) deslocada de N dias a partir de hoje, no fuso local. */
function isoEmDias(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mes}-${dia}`;
}

// Fixture ancorada em hoje: a data fixa '2027-01-15' cai exatamente na fronteira
// de 30 dias em 16/12/2026, e o ASO passa a ser "Vencendo" — o teste reprovava
// sozinho conforme o calendario andava.
=======
const isoEmDias = (dias: number) => {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

>>>>>>> origin/main
const MOCK_ASOS = [
  {
    id: 'aso-001',
    tipo: 'Admissional',
    data_exame: '2025-01-15',
    data_validade: isoEmDias(365),
    medico_nome: 'Dr. Santos',
    colaborador: { nome_completo: 'João Silva' },
  },
];

describe('SSTExamesTab', () => {
  it('renders ASOs por Tipo chart title', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} />);
    expect(screen.getByText('ASOs por Tipo')).toBeInTheDocument();
  });

  it('renders ASOs por Departamento chart title', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} />);
    expect(screen.getByText('ASOs por Departamento')).toBeInTheDocument();
  });

  it('renders Colaborador table header', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} />);
    expect(screen.getByText('Colaborador')).toBeInTheDocument();
  });

  it('renders Tipo table header', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} />);
    expect(screen.getByText('Tipo')).toBeInTheDocument();
  });

  it('shows empty state when no asos', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} />);
    expect(screen.getByText('Nenhum ASO cadastrado')).toBeInTheDocument();
  });

  it('renders colaborador name when asos provided', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} asos={MOCK_ASOS} />);
    expect(screen.getByText('João Silva')).toBeInTheDocument();
  });

  it('renders Válido badge for non-expired ASO', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} asos={MOCK_ASOS} />);
    expect(screen.getByText('Válido')).toBeInTheDocument();
  });

  it('renders medico name in table row', () => {
    render(<SSTExamesTab {...DEFAULT_PROPS} asos={MOCK_ASOS} />);
    expect(screen.getByText('Dr. Santos')).toBeInTheDocument();
  });
});
