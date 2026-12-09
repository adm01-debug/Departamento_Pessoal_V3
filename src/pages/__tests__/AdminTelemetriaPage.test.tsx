import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const { listarMock, purgarMock, toastSuccess, toastError } = vi.hoisted(() => ({
  listarMock: vi.fn(),
  purgarMock: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/services/telemetriaService', () => ({
  telemetriaService: { listar: listarMock, purgar: purgarMock },
}));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/admin/telemetry/TelemetryCharts', () => ({ TelemetryCharts: () => null }));
vi.mock('@/components/admin/telemetry/TelemetryStatsCards', () => ({ TelemetryStatsCards: () => null }));
vi.mock('@/components/admin/telemetry/TelemetryTopOffenders', () => ({ TelemetryTopOffenders: () => null }));
vi.mock('@/components/admin/telemetry/TelemetryFilters', () => ({
  TelemetryFilters: ({ rowCount }: { rowCount: number }) => <div>linhas:{rowCount}</div>,
}));
vi.mock('@/components/admin/telemetry/TelemetryTable', () => ({
  TelemetryTable: ({ rows, isLoading }: { rows: unknown[]; isLoading: boolean }) => (
    <div>{isLoading ? 'carregando' : `tabela:${rows.length}`}</div>
  ),
}));

import AdminTelemetriaPage from '../AdminTelemetriaPage';

const linha = {
  id: '1',
  operation: 'select',
  table_name: 'colaboradores',
  rpc_name: null,
  duration_ms: 1200,
  record_count: 10,
  query_limit: null,
  query_offset: null,
  count_mode: null,
  severity: 'slow',
  error_message: null,
  user_id: null,
  created_at: '2026-12-09T10:00:00Z',
  trace_id: null,
};

function renderPagina() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AdminTelemetriaPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('AdminTelemetriaPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarMock.mockResolvedValue([linha]);
    purgarMock.mockResolvedValue(3);
  });

  it('lista pela RPC do servidor e entrega as linhas à tabela', async () => {
    renderPagina();
    expect(screen.getByText('carregando')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('tabela:1')).toBeInTheDocument());
    expect(listarMock).toHaveBeenCalledWith(expect.objectContaining({ severidade: null, limite: 500 }));
  });

  it('sem linhas, a tabela recebe a lista vazia e o CSV avisa que não há dado', async () => {
    listarMock.mockResolvedValue([]);
    renderPagina();
    await waitFor(() => expect(screen.getByText('tabela:0')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /csv/i }));
    expect(toastError).toHaveBeenCalledWith('Nenhum dado para exportar');
  });

  it('Limpar +7d chama a purga do servidor e informa quantas linhas saíram', async () => {
    renderPagina();
    await waitFor(() => expect(screen.getByText('tabela:1')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /limpar \+7d/i }));
    await waitFor(() => expect(purgarMock).toHaveBeenCalledTimes(1));
    expect(toastSuccess).toHaveBeenCalledWith('3 registro(s) com mais de 7 dias removido(s)');
  });

  it('mostra o motivo quando a purga é recusada pelo servidor', async () => {
    purgarMock.mockRejectedValue(new Error('corte mais novo que 24h'));
    renderPagina();
    await waitFor(() => expect(screen.getByText('tabela:1')).toBeInTheDocument());
    await userEvent.click(screen.getByRole('button', { name: /limpar \+7d/i }));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith('Erro ao limpar dados antigos: corte mais novo que 24h')
    );
  });
});
