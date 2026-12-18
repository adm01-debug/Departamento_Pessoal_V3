import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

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

import { FeriasSaldoReport } from '../ferias/FeriasSaldoReport';

/** Monta o componente com um QueryClient exclusivo (sem cache entre testes). */
function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(
    <QueryClientProvider client={qc}>
      <FeriasSaldoReport />
    </QueryClientProvider>
  );
}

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
  cleanup();
  vi.clearAllMocks();
  mockColaboradorList.mockResolvedValue([COLAB]);
  mockListPeriodos.mockResolvedValue([periodo()]);
  mockListarUso.mockResolvedValue([]);
});

describe('FeriasSaldoReport', () => {
  it('mostra o título do relatório', async () => {
    montar();
    expect(await screen.findByText(/Saldo de F.*rias por Colaborador/i)).toBeInTheDocument();
  });

  it('calcula o saldo a partir dos períodos aquisitivos reais', async () => {
    mockListarUso.mockResolvedValue([
      { periodo_aquisitivo_id: 'p-1', dias_gozo: 10, dias_abono: 0, status: 'aprovada' },
    ]);
    montar();
    expect(await screen.findByText('João Silva')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
  });

  it('não inventa saldo quando o colaborador não tem período aquisitivo', async () => {
    mockListPeriodos.mockResolvedValue([]);
    montar();
    // Sem período, o saldo é 0 — nunca um número derivado do UUID.
    expect(await screen.findByText('João Silva')).toBeInTheDocument();
    expect(screen.getByText('0')).toBeInTheDocument();
    expect(screen.getByText(/0% de 0 dias/)).toBeInTheDocument();
  });
});
