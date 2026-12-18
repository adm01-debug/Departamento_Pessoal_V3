import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const mockListPeriodos = vi.fn();
const mockListarUso = vi.fn();
const mockColaboradorList = vi.fn();

vi.mock('@/services', () => ({
  feriasService: {
    listPeriodosAquisitivos: (...a: unknown[]) => mockListPeriodos(...a),
    listarUsoPorColaborador: (...a: unknown[]) => mockListarUso(...a),
  },
  colaboradorService: { list: (...a: unknown[]) => mockColaboradorList(...a) },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }),
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ className }: { className?: string }) => <div data-testid="skeleton" className={className} />,
}));

import { wrapper } from '@/test/queryWrapper';
import { FeriasSaldoReport } from '../ferias/FeriasSaldoReport';

const COLAB = { id: 'col-001', nome_completo: 'João Silva', departamento: 'TI' };

function periodo(over: Record<string, unknown> = {}) {
  return {
    id: 'p-1',
    data_inicio: '2025-01-01',
    data_fim: '2025-12-31',
    data_limite_concessao: '2026-12-31',
    dias_direito: 30,
    perdeu_direito: false,
    status: 'aberto',
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockColaboradorList.mockResolvedValue([COLAB]);
  mockListPeriodos.mockResolvedValue([periodo()]);
  mockListarUso.mockResolvedValue([]);
});

describe('FeriasSaldoReport', () => {
  it('mostra o título do relatório', async () => {
    render(<FeriasSaldoReport />, { wrapper });
    expect(await screen.findByText(/Saldo de F.*rias por Colaborador/i)).toBeInTheDocument();
  });

  it('calcula o saldo a partir dos períodos aquisitivos reais', async () => {
    mockListarUso.mockResolvedValue([
      { periodo_aquisitivo_id: 'p-1', dias_gozo: 10, dias_abono: 0, status: 'aprovada' },
    ]);
    render(<FeriasSaldoReport />, { wrapper });
    expect(await screen.findByText('João Silva')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
  });

  it('não inventa saldo quando não há período aquisitivo', async () => {
    mockListPeriodos.mockResolvedValue([]);
    render(<FeriasSaldoReport />, { wrapper });
    expect(
      await screen.findByText(/Nenhum período aquisitivo aberto/i)
    ).toBeInTheDocument();
  });
});
