import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/services/edgeFunctionsService', () => ({ edgeFunctionsService: { gerarGuias: vi.fn() } }));

import { FGTSDigitalDashboard } from '../folha/FGTSDigitalDashboard';
import type { FgtsDigitalLinha } from '@/components/obrigacoes/FgtsDigitalTable';

const guia = (over: Partial<FgtsDigitalLinha> = {}): FgtsDigitalLinha => ({
  id: 'g1',
  competencia: '2026-05',
  tipo: 'mensal',
  valor_total: 1000,
  vencimento: '2026-06-20',
  status: 'calculada',
  gfd_protocolo: 'GFD-1234567890',
  gfd_data_geracao: '2026-06-05T10:00:00Z',
  ...over,
});

const base = { empresaId: 'emp-1', competencia: '05/2026' };

describe('FGTSDigitalDashboard', () => {
  it('mostra a competência selecionada e não registrada quando não há guia', () => {
    render(<FGTSDigitalDashboard {...base} guias={[]} totalApurado={0} />);
    expect(screen.getByText('FGTS Digital')).toBeInTheDocument();
    expect(screen.getByText('Competência 05/2026')).toBeInTheDocument();
    expect(screen.getByText('Não registrada')).toBeInTheDocument();
    expect(screen.getByText('Aguardando guias')).toBeInTheDocument();
  });

  it('usa o status e o vencimento reais da guia da competência', () => {
    render(<FGTSDigitalDashboard {...base} guias={[guia()]} totalApurado={0} />);
    // status aparece no tile e no selo da guia
    expect(screen.getAllByText('Calculada')).toHaveLength(2);
    expect(screen.getByText('20/06/2026')).toBeInTheDocument();
  });

  it('ignora guias de outras competências', () => {
    render(
      <FGTSDigitalDashboard {...base} guias={[guia({ competencia: '2026-04', status: 'paga' })]} totalApurado={0} />
    );
    expect(screen.getByText('Não registrada')).toBeInTheDocument();
  });

  it('concilia quando o registro e a folha batem', () => {
    render(<FGTSDigitalDashboard {...base} guias={[guia({ valor_total: 1000 })]} totalApurado={1000} />);
    expect(screen.getByText('Conciliado')).toBeInTheDocument();
  });

  it('marca divergência com a diferença entre folha e FGTS Digital', () => {
    render(<FGTSDigitalDashboard {...base} guias={[guia({ valor_total: 1000 })]} totalApurado={1500} />);
    expect(screen.getByText('Divergente')).toBeInTheDocument();
    expect(screen.getByText(/Diferença de/)).toBeInTheDocument();
  });

  it('renderiza o identificador interno da guia', () => {
    render(<FGTSDigitalDashboard {...base} guias={[guia()]} totalApurado={0} />);
    expect(screen.getByText(/GFD-12345678/)).toBeInTheDocument();
  });
});
