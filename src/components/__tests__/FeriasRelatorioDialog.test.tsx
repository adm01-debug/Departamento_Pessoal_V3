import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div role="dialog">{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogTrigger: ({ children }: { children?: ReactNode }) => children,
  DialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children?: ReactNode }) => <button>{children}</button>,
  SelectValue: ({ placeholder }: { children?: ReactNode; placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: { children?: ReactNode; value?: string }) => (
    <div data-value={value}>{children}</div>
  ),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: vi.fn(() => ({ empresaAtual: { id: 'emp-001', nome: 'Empresa Teste' } })),
}));

vi.mock('@/utils/feriasPDF', () => ({
  feriasPDF: { gerarRelatorioKPIs: vi.fn().mockResolvedValue(undefined) },
}));

import { FeriasRelatorioDialog } from '../ferias/FeriasRelatorioDialog';
import type { Ferias } from '@/types/entities';
import type { FeriasKpiStats } from '@/utils/feriasPDF';

const MOCK_STATS: FeriasKpiStats = {
  total: 10,
  aprovadas: 5,
  pendentes: 3,
  vencidas: 2,
  emGozo: 1,
  abonoPecuniario: 0,
};

const MOCK_DATA: Ferias[] = [
  {
    id: 'fer-001',
    colaborador_id: 'c1',
    empresa_id: 'e1',
    data_inicio: '2026-06-01',
    data_fim: '2026-06-30',
    status: 'aprovada',
    colaborador: { nome_completo: 'João Silva' },
  },
  {
    id: 'fer-002',
    colaborador_id: 'c2',
    empresa_id: 'e1',
    data_inicio: '2026-05-01',
    data_fim: '2026-05-20',
    status: 'solicitada',
    colaborador: { nome_completo: 'Maria Souza' },
  },
];

describe('FeriasRelatorioDialog', () => {
  // O filtro padrão do diálogo é "Últimos 6 meses" e compara `data_inicio` com
  // `subMonths(new Date(), 6)` (FeriasRelatorioDialog.tsx:30-32). Com MOCK_DATA em
  // datas fixas, o resultado passava a depender do dia em que a suíte rodasse: em
  // 2026-12-01 o corte alcançou exatamente 2026-06-01 e o `isAfter` estrito passou a
  // excluir o registro de "João Silva", quebrando o teste sem nenhuma mudança de
  // código. Fixar o relógio mantém a asserção sobre a regra, não sobre o calendário.
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders Relatório PDF trigger button', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByRole('button', { name: /Relat.*rio PDF/i })).toBeInTheDocument();
  });

  it('renders Gerar Relatório de Férias dialog title', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByText(/Gerar Relat.*rio de F.*rias/i)).toBeInTheDocument();
  });

  it('renders Selecione o Período label', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByText('Selecione o Período')).toBeInTheDocument();
  });

  it('renders Últimos 6 meses period option', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByText('Últimos 6 meses')).toBeInTheDocument();
  });

  it('renders Ano Atual period option', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByText(/Ano Atual/i)).toBeInTheDocument();
  });

  it('renders Download PDF button', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByRole('button', { name: /Download PDF/i })).toBeInTheDocument();
  });

  it('shows empty state when no data', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={[]} />);
    expect(screen.getByText(/Nenhum registro encontrado para este per.*odo/i)).toBeInTheDocument();
  });

  it('renders colaborador name from data when provided', () => {
    render(<FeriasRelatorioDialog stats={MOCK_STATS} data={MOCK_DATA} />);
    expect(screen.getByText('João Silva')).toBeInTheDocument();
  });
});
