import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConversaoFunil, ItemFunil } from '../analyticsComum';

const atrasoEtapa = vi.fn((indice: number) => 0.35 + Math.max(0, indice - 1) * 0.12);
const atrasoMiniCard = vi.fn((indice: number) => 0.95 + indice * 0.1);

vi.mock('../analyticsFunilAnimacao', async () => {
  const real = await vi.importActual<typeof import('../analyticsFunilAnimacao')>('../analyticsFunilAnimacao');
  return { ...real, atrasoEtapa: (i: number) => atrasoEtapa(i), atrasoMiniCard: (i: number) => atrasoMiniCard(i) };
});

vi.mock('@/lib/motionMode', () => ({ useMovimentoReduzido: () => false }));

vi.mock('@/hooks/useEntradaCardConcluida', () => ({
  useEntradaCardConcluida: () => ({ entradaConcluida: true, aoConcluirEntrada: () => {} }),
}));

const { AnalyticsFunil } = await import('../AnalyticsFunil');

const funil: ItemFunil[] = [
  { id: 'triagem', label: 'Triagem', total: 10, percentual: 100 },
  { id: 'entrevista', label: 'Entrevista', total: 8, percentual: 80 },
  { id: 'teste', label: 'Teste', total: 5, percentual: 50 },
  { id: 'proposta', label: 'Proposta', total: 2, percentual: 20 },
  { id: 'contratado', label: 'Contratado', total: 1, percentual: 10 },
] as ItemFunil[];

const conversoes: ConversaoFunil[] = [
  { de: 'Triagem', para: 'Entrevista', percentual: 80 },
  { de: 'Entrevista', para: 'Teste', percentual: 62.5 },
  { de: 'Teste', para: 'Proposta', percentual: 40 },
  { de: 'Proposta', para: 'Contratado', percentual: 50 },
];

describe('AnalyticsFunil — coreografia de analyticsFunilAnimacao', () => {
  beforeEach(() => {
    atrasoEtapa.mockClear();
    atrasoMiniCard.mockClear();
  });

  it('usa a coreografia nas etapas seguintes e nos mini cards', () => {
    render(<AnalyticsFunil funil={funil} conversoes={conversoes} total={10} fora={0} index={0} />);

    // Desktop: etapas 1..4 deslizam (a Triagem expande, sem atraso de deslize).
    // Mobile: a lista desliza desde a primeira linha, então o índice 0 também entra.
    expect(atrasoEtapa.mock.calls.map(([i]) => i)).toEqual([1, 2, 3, 4, 0, 1, 2, 3, 4]);
    expect(atrasoMiniCard.mock.calls.map(([i]) => i)).toEqual([0, 1, 2, 3]);
  });

  it('renderiza as cinco etapas e as quatro conversões', () => {
    render(<AnalyticsFunil funil={funil} conversoes={conversoes} total={10} fora={0} index={0} />);

    expect(screen.getAllByText('Triagem').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Contratado').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Triagem → Entrevista').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Proposta → Contratado').length).toBeGreaterThan(0);
  });
});
