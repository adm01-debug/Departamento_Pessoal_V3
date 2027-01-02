// E028: a calculadora de férias mostra INSS e líquido. Enquanto a tabela oficial
// de INSS da competência não sai, o resultado precisa dizer que é provisório.
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockCalcularFerias, Nada, Filhos } = vi.hoisted(() => ({
  mockCalcularFerias: vi.fn(),
  Nada: () => null,
  Filhos: ({ children }: { children?: import('react').ReactNode }) => children,
}));

vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ actions, children }: { actions?: ReactNode; children?: ReactNode }) => (
    <>
      {actions}
      {children}
    </>
  ),
}));
vi.mock('@/components/ferias', () => ({
  FeriasKPIs: Nada,
  FeriasTable: Nada,
  FeriasDashboard: Nada,
  FeriasInsights: Nada,
  FeriasAlertasPagamentoCard: Nada,
  FeriasAlertasCriticosCard: Nada,
  FeriasReconciliacaoCard: Nada,
  FeriasReconciliacaoHistoricoCard: Nada,
  FeriasForm: Nada,
}));
vi.mock('@/components/ferias/FeriasColetivasTab', () => ({ FeriasColetivasTab: Nada }));
vi.mock('@/components/ferias/FeriasRelatorioDialog', () => ({ FeriasRelatorioDialog: Nada }));
vi.mock('@/components/ferias/CalendarioFerias', () => ({ CalendarioFerias: Nada }));
vi.mock('@/components/ferias/GerenciamentoPeriodos', () => ({ GerenciamentoPeriodos: Nada }));
vi.mock('@/components/ferias/FeriasSaldoReport', () => ({ FeriasSaldoReport: Nada }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: Filhos,
  DialogContent: Filhos,
  DialogHeader: Filhos,
  DialogTitle: Filhos,
  DialogTrigger: Filhos,
}));
vi.mock('@/hooks/useFerias', () => ({
  useFerias: () => ({ ferias: [], totalCount: 0, isLoading: false, isFetching: false, isError: false }),
}));
vi.mock('@/hooks/useAbaNaUrl', () => ({ useAbaNaUrl: () => ['dashboard', vi.fn()] }));
vi.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: [] }) }));
vi.mock('@/services', () => ({ colaboradorService: { list: vi.fn() } }));
vi.mock('@/hooks/useFeriasAprovacao', () => ({ useFeriasAprovacao: () => ({}) }));
vi.mock('@/hooks/useEmpresas', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/contexts', () => ({ useAuth: () => ({ isAdmin: true, hasRole: () => true }) }));
vi.mock('@/hooks/useDataAccessLog', () => ({ useDataAccessLog: vi.fn() }));
vi.mock('@/services/loggerService', () => ({ loggerService: { error: vi.fn() } }));
vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { calcularFerias: mockCalcularFerias },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import FeriasPage from '../FeriasPage';

const calcular = () => {
  render(
    <MemoryRouter>
      <FeriasPage />
    </MemoryRouter>
  );
  fireEvent.change(screen.getByLabelText(/Salário/i), { target: { value: '3000' } });
  fireEvent.click(screen.getByRole('button', { name: /^Calcular$/ }));
};

describe('E028: calculadora de férias e o aviso de provisório', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    mockCalcularFerias.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('01/2027: mostra PROVISÓRIO no resultado local e no do servidor', async () => {
    vi.setSystemTime(new Date('2027-01-15T12:00:00'));
    mockCalcularFerias.mockResolvedValue({
      data: { inss: 321.09, liquido: 3500, tabelas_provisorias: ['INSS'] },
    });
    calcular();

    expect(screen.getByRole('alert')).toHaveTextContent(/PROVISÓRIO: .* de INSS\./);
    expect(await screen.findByText(/321,09/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(/PROVISÓRIO: .* de INSS\./);
  });

  it('12/2026: sem aviso', async () => {
    vi.setSystemTime(new Date('2026-12-15T12:00:00'));
    mockCalcularFerias.mockResolvedValue({ data: { inss: 321.09, liquido: 3500 } });
    calcular();

    expect(await screen.findByText(/321,09/)).toBeInTheDocument();
    expect(screen.queryByText(/PROVISÓRIO/)).not.toBeInTheDocument();
  });
});
