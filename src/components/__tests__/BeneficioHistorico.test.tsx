import type { ComponentType, ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/ui/table', () => ({
  TableEmpty: ({
    titulo,
    descricao,
    acao,
    filtrado,
    tituloFiltrado,
    descricaoFiltrado,
    onLimpar,
    icon,
    iconeFiltro,
    ...rest
  }: {
    titulo?: string;
    descricao?: string;
    acao?: { label: string; onClick?: () => void };
    filtrado?: boolean;
    tituloFiltrado?: string;
    descricaoFiltrado?: string;
    onLimpar?: () => void;
    icon?: unknown;
    iconeFiltro?: unknown;
  } & Record<string, unknown>) => {
    const Icone = (filtrado ? iconeFiltro : icon) as ComponentType | null;
    return (
      <tr {...rest}>
        <td>
          <p>{filtrado ? (tituloFiltrado ?? 'Nenhum resultado com este filtro') : titulo}</p>
          {(filtrado ? descricaoFiltrado : descricao) ? <p>{filtrado ? descricaoFiltrado : descricao}</p> : null}
          {filtrado ? (
            <button onClick={onLimpar}>Limpar filtro</button>
          ) : acao ? (
            <button onClick={acao.onClick}>{acao.label}</button>
          ) : null}
          {Icone ? <Icone /> : null}
        </td>
      </tr>
    );
  },
  Table: ({ children }: { children?: ReactNode }) => <table>{children}</table>,
  TableHeader: ({ children }: { children?: ReactNode }) => <thead>{children}</thead>,
  TableBody: ({ children }: { children?: ReactNode }) => <tbody>{children}</tbody>,
  TableHead: ({ children }: { children?: ReactNode }) => <th>{children}</th>,
  TableRow: ({ children }: { children?: ReactNode }) => <tr>{children}</tr>,
  TableCell: ({ children, colSpan }: { children?: ReactNode; colSpan?: number }) => (
    <td colSpan={colSpan}>{children}</td>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
}));

vi.mock('@/components/ui/spinner', () => ({
  Spinner: () => <div data-testid="spinner" />,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ data: [], error: null }),
    })),
  },
}));

vi.mock('date-fns', () => ({
  format: vi.fn(() => '01/07/2026 10:00'),
}));

vi.mock('date-fns/locale', () => ({ ptBR: {} }));

vi.mock('@tanstack/react-query', () => ({
  useQuery: vi.fn(() => ({ data: [], isLoading: false })),
}));

import { BeneficioHistorico } from '../beneficios/BeneficioHistorico';

const MOCK_MOVIMENTACOES = [
  {
    id: 'mov-001',
    tipo_movimentacao: 'adesao',
    created_at: '2026-07-01T10:00:00',
    motivo: 'Admissão do colaborador',
    colaboradores: { nome_completo: 'Pedro Alves' },
    beneficios: { nome: 'Plano de Saúde' },
  },
  {
    id: 'mov-002',
    tipo_movimentacao: 'exclusao',
    created_at: '2026-06-01T09:00:00',
    motivo: null,
    colaboradores: { nome_completo: 'Lucia Campos' },
    beneficios: { nome: 'Vale Refeição' },
  },
];

describe('BeneficioHistorico', () => {
  it('renders Spinner when loading', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: undefined, isLoading: true } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByTestId('spinner')).toBeInTheDocument();
  });

  it('renders Data column header', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: [], isLoading: false } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByText('Data')).toBeInTheDocument();
  });

  it('renders Tipo column header', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: [], isLoading: false } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByText('Tipo')).toBeInTheDocument();
  });

  it('renders Colaborador header when beneficioId is set', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: [], isLoading: false } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByText('Colaborador')).toBeInTheDocument();
  });

  it('renders Benefício header when colaboradorId is set', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: [], isLoading: false } as never);
    render(<BeneficioHistorico colaboradorId="col-001" />);
    expect(screen.getByText('Benefício')).toBeInTheDocument();
  });

  it('renders empty state message when no movimentacoes', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: [], isLoading: false } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByText(/Nenhuma movimentação registrada/i)).toBeInTheDocument();
  });

  it('renders adesao badge', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: MOCK_MOVIMENTACOES, isLoading: false } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByText('adesao')).toBeInTheDocument();
  });

  it('renders colaborador name when beneficioId provided', async () => {
    const { useQuery } = await import('@tanstack/react-query');
    vi.mocked(useQuery).mockReturnValueOnce({ data: MOCK_MOVIMENTACOES, isLoading: false } as never);
    render(<BeneficioHistorico beneficioId="ben-001" />);
    expect(screen.getByText('Pedro Alves')).toBeInTheDocument();
  });
});
