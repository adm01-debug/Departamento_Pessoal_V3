import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/**
 * ============================================================================
 * "HISTÓRICO PROFISSIONAL" — O RITMO VEM DE `ui/timelineReveal`, NÃO DE NÚMERO
 * SOLTO NO CARD.
 *
 * `TrabalhoHierarquiaTabTimeline` é a linha do tempo horizontal do card; o
 * módulo `ui/timelineReveal` é a FONTE ÚNICA do ritmo dela (duração do traço,
 * passo entre marcadores, easings). Antes esses números viviam duplicados
 * inline no card e o módulo não tinha nenhum importador — o que este teste
 * trava é justamente a LIGAÇÃO:
 *
 *   1. o card chama `atrasoMarcadorTimeline` uma vez por etapa, nas posições
 *      0..3 e com a GEOMETRIA desta linha (3 passos), na ordem da esquerda
 *      para a direita;
 *   2. traço, marcador e informações recebem as props do módulo
 *      (`propsTracoTimeline` / `propsMarcadorTimeline` / `propsInfoTimeline`);
 *   3. o traço é ancorado à ESQUERDA (`transformOrigin: 'left'`) — era à
 *      direita antes da ligação, então esta é a asserção que quebra se alguém
 *      voltar os números para dentro do card.
 *
 * A `framer-motion` aqui é a REAL: além das chamadas, o teste confere o estado
 * FINAL que o usuário vê — as 4 etapas presentes e visíveis —, não a intenção
 * da animação, que o jsdom não roda.
 * ============================================================================
 */

const { mockBuscarPorId, mockListarSubordinados, mockUseVinculos } = vi.hoisted(() => ({
  mockBuscarPorId: vi.fn(),
  mockListarSubordinados: vi.fn(async () => [] as { id: string; nome_completo: string }[]),
  mockUseVinculos: vi.fn(),
}));

vi.mock('@/services', () => ({
  colaboradorService: {
    buscarPorId: mockBuscarPorId,
    list: vi.fn(async () => []),
    listarSubordinados: mockListarSubordinados,
  },
}));
vi.mock('@/services/cargoService', () => ({ cargoService: { buscarPorId: vi.fn() } }));
vi.mock('@/services/localTrabalhoService', () => ({ localTrabalhoService: { buscarPorId: vi.fn() } }));
vi.mock('@/hooks/useTabelasReferencia', () => ({
  useCentrosCusto: vi.fn(() => ({ data: [], isLoading: false })),
}));
vi.mock('@/hooks/useColaboradorDetalhes', () => ({
  useTimes: vi.fn(() => ({ data: [], isLoading: false })),
}));
vi.mock('@/hooks/useColaboradorLotacao', () => ({
  useLotacaoPrincipal: vi.fn(() => ({ data: null, isLoading: false })),
  useLotacoesCatalogo: vi.fn(() => ({ data: [], isLoading: false })),
  useDefinirLotacaoPrincipal: vi.fn(() => ({ mutate: vi.fn(), isPending: false })),
}));
// É este hook que alimenta a linha do tempo: com `data: []` o card mostra
// "Nenhum vínculo registrado" e a linha nem é montada
// (TrabalhoHierarquiaTab.tsx:729), então o teste precisa de vínculos reais.
vi.mock('@/hooks/useVinculos', () => ({ useVinculosColaborador: mockUseVinculos }));
vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1' }, empresaAtualId: 'emp-1' }),
}));
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ pode: () => true, estado: 'success' }),
}));

// Espiões POR CIMA da implementação real: o que se prova é que o card chama o
// módulo, sem trocar o comportamento dele por um dublê.
const { spyAtraso, spyTraco, spyMarcador, spyInfo, atrasosDevolvidos } = vi.hoisted(() => ({
  spyAtraso: vi.fn(),
  spyTraco: vi.fn(),
  spyMarcador: vi.fn(),
  spyInfo: vi.fn(),
  atrasosDevolvidos: [] as number[],
}));
vi.mock('@/components/ui/timelineReveal', async (importOriginal) => {
  const real = await importOriginal<typeof import('../ui/timelineReveal')>();
  return {
    ...real,
    atrasoMarcadorTimeline: (...args: Parameters<typeof real.atrasoMarcadorTimeline>) => {
      spyAtraso(...args);
      const atraso = real.atrasoMarcadorTimeline(...args);
      atrasosDevolvidos.push(atraso);
      return atraso;
    },
    propsTracoTimeline: (...args: Parameters<typeof real.propsTracoTimeline>) => {
      spyTraco(...args);
      return real.propsTracoTimeline(...args);
    },
    propsMarcadorTimeline: (...args: Parameters<typeof real.propsMarcadorTimeline>) => {
      spyMarcador(...args);
      return real.propsMarcadorTimeline(...args);
    },
    propsInfoTimeline: (...args: Parameters<typeof real.propsInfoTimeline>) => {
      spyInfo(...args);
      return real.propsInfoTimeline(...args);
    },
  };
});

import { TrabalhoHierarquiaTab } from '../colaborador-detalhes/TrabalhoHierarquiaTab';
import {
  DURACAO_TRACO_TIMELINE,
  FRACAO_ULTIMO_MARCADOR_TIMELINE,
  atrasoMarcadorTimeline,
  propsTracoTimeline,
} from '../ui/timelineReveal';

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, React.createElement(MemoryRouter, null, children));
}

const VINCULOS = [
  { id: 'v1', data_inicio: '2020-03-01', data_fim: '2022-06-30' },
  { id: 'v2', data_inicio: '2023-01-10', data_fim: null },
];

async function renderTimeline() {
  mockBuscarPorId.mockResolvedValue({ id: 'col-1', empresa_id: 'emp-1', cargo: 'Analista' });
  mockUseVinculos.mockReturnValue({ data: VINCULOS, isLoading: false });
  const view = render(<TrabalhoHierarquiaTab colaboradorId="col-1" />, { wrapper });
  await waitFor(() => expect(screen.getByText('Admissão inicial')).toBeInTheDocument());
  return view;
}

describe('TrabalhoHierarquiaTab — linha do tempo ligada a ui/timelineReveal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    atrasosDevolvidos.length = 0;
  });

  it('pede o atraso de cada etapa ao módulo, nas posições 0..3 e com a geometria da linha', async () => {
    await renderTimeline();

    const posicoes = spyAtraso.mock.calls.map((c) => c[0]);
    expect(posicoes).toEqual([0, 1, 2, 3]);
    // Geometria desta linha: 4 etapas = 3 passos. Se virar outro número, o
    // passo deixa de bater com a chegada da ponta do traço.
    for (const chamada of spyAtraso.mock.calls) {
      expect(chamada[1]).toEqual({ passos: 3 });
    }
  });

  it('deriva o passo da duração do traço, em vez de um número solto no card', async () => {
    await renderTimeline();

    const atrasos = atrasosDevolvidos;
    const passoEsperado = (DURACAO_TRACO_TIMELINE * FRACAO_ULTIMO_MARCADOR_TIMELINE) / 3;
    expect(atrasos[0]).toBe(0);
    expect(atrasos[1]).toBeCloseTo(passoEsperado, 6);
    expect(atrasos[2]).toBeCloseTo(passoEsperado * 2, 6);
    expect(atrasos[3]).toBeCloseTo(passoEsperado * 3, 6);
    // Último marcador dentro do traço: nasce antes de a ponta terminar.
    expect(atrasos[3]).toBeLessThan(DURACAO_TRACO_TIMELINE);
  });

  it('usa as props do módulo no traço, nos marcadores e nas informações', async () => {
    await renderTimeline();

    expect(spyTraco).toHaveBeenCalledTimes(1);
    // 4 etapas na linha do tempo (o card "Hierarquia" não usa estes helpers).
    expect(spyMarcador).toHaveBeenCalledTimes(4);
    expect(spyInfo).toHaveBeenCalledTimes(4);
  });

  it('ancora o traço à esquerda — era à direita antes da ligação', async () => {
    const { container } = await renderTimeline();

    const traco = container.querySelector('.absolute.top-4.left-4.right-4');
    expect(traco).not.toBeNull();
    expect((traco as HTMLElement).style.transformOrigin).toBe('left');
  });

  it('monta as 4 etapas da linha, na ordem da esquerda para a direita', async () => {
    const { container } = await renderTimeline();

    const rotulos = [...container.querySelectorAll('p.text-\\[11px\\]')].map((el) => el.textContent);
    for (const etapa of ['Admissão inicial', 'Passagem atual', 'Local de trabalho', 'Situação atual']) {
      expect(rotulos).toContain(etapa);
    }
    expect(rotulos.indexOf('Admissão inicial')).toBeLessThan(rotulos.indexOf('Situação atual'));
  });

  it('passa o modo de movimento do app para o módulo, que é quem zera o traço', async () => {
    await renderTimeline();

    // O card não decide sozinho se reduz movimento: repassa `useMovimentoReduzido()`
    // (fonte única, src/lib/motionMode.ts:91) como 2º argumento. Em teste o repo
    // força movimento completo (MOTION_REDUCED_MODE = 'never' no dev), então aqui
    // o valor é `false` — o que se trava é o CANAL, não o valor.
    expect(spyTraco).toHaveBeenCalledWith(true, false);
    for (const chamada of spyAtraso.mock.calls) {
      expect(chamada[2]).toBe(false);
    }

    // E o módulo, que é quem manda no ritmo, zera de fato quando o canal diz
    // para reduzir — sem isso o traço animaria mesmo com a preferência ligada.
    expect(propsTracoTimeline(true, true).transition.duration).toBe(0);
    expect(atrasoMarcadorTimeline(3, { passos: 3 }, true)).toBe(0);
  });
});
