import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// O card original era mock puro. Estes testes cobrem a conta real e a UI.
vi.mock('framer-motion', () => {
  const Motion = ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => (
    <div {...props}>{children}</div>
  );
  return { motion: { div: Motion } };
});

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  return { ...actual, useQuery: () => ({ data: null, isLoading: false }) };
});

const equipe = [
  { id: 'col-1', nome_completo: 'Ana Silva' },
  { id: 'col-2', nome_completo: 'João Santos' },
];
const registros = [
  { colaborador_id: 'col-1', data: '2026-07-01', entrada_1: '08:00', atraso_minutos: 0 },
  { colaborador_id: 'col-2', data: '2026-07-01', entrada_1: '08:20', atraso_minutos: 20 },
];

vi.mock('@/hooks/usePontoDashboard', async () => {
  const real = await vi.importActual<typeof import('@/hooks/usePontoDashboard')>(
    '@/hooks/usePontoDashboard'
  );
  return {
    ...real,
    useColaboradoresEquipePonto: () => ({ data: equipe, isLoading: false }),
    useRegistrosPontoEmpresa: () => ({ data: registros, isLoading: false }),
  };
});

const auth = { user: { email: 'ana@promo.test' } };
vi.mock('@/contexts', () => ({ useAuth: () => auth }));

import { calcularRankingAssiduidade } from '../ponto/pontoRanking';
import { PontoLeaderboard } from '../ponto/PontoLeaderboard';

type Registro = Parameters<typeof calcularRankingAssiduidade>[1][number];

function reg(colaboradorId: string, data: string, entrada: string | null, atraso = 0): Registro {
  return {
    id: `${colaboradorId}-${data}`,
    colaborador_id: colaboradorId,
    data,
    entrada_1: entrada,
    saida_1: entrada ? '17:00' : null,
    entrada_2: null,
    saida_2: null,
    horas_trabalhadas: entrada ? '08:00' : null,
    horas_extras: null,
    horas_falta: entrada ? null : '08:00',
    atraso_minutos: atraso,
  };
}

describe('calcularRankingAssiduidade', () => {
  it('ordena por pontualidade e posiciona a partir de 1', () => {
    const ranking = calcularRankingAssiduidade(
      equipe,
      [
        reg('col-1', '2026-07-01', '08:00'),
        reg('col-1', '2026-07-02', '08:00'),
        reg('col-2', '2026-07-01', '08:00'),
        reg('col-2', '2026-07-02', '08:20', 20),
      ]
    );
    expect(ranking.map((l) => l.nome)).toEqual(['Ana Silva', 'João Santos']);
    expect(ranking.map((l) => l.posicao)).toEqual([1, 2]);
    expect(ranking[0].score).toBe(100);
    expect(ranking[1].score).toBe(50);
  });

  it('conta streak como dias pontuais consecutivos e zera no atraso', () => {
    const [ana] = calcularRankingAssiduidade(
      [{ id: 'col-1', nome_completo: 'Ana Silva' }],
      [
        reg('col-1', '2026-07-01', '08:00'),
        reg('col-1', '2026-07-02', '08:00'),
        reg('col-1', '2026-07-03', '08:10', 10),
        reg('col-1', '2026-07-04', '08:00'),
      ]
    );
    expect(ana.streak).toBe(2);
    expect(ana.pontual).toBe(3);
    expect(ana.atrasado).toBe(1);
  });

  it('falta não entra no denominador, mas zera o streak', () => {
    const [ana] = calcularRankingAssiduidade(
      [{ id: 'col-1', nome_completo: 'Ana Silva' }],
      [reg('col-1', '2026-07-01', '08:00'), reg('col-1', '2026-07-02', null)]
    );
    expect(ana.score).toBe(100);
    expect(ana.ausente).toBe(1);
    expect(ana.streak).toBe(1);
  });

  it('quem não tem registro no período fica fora do ranking', () => {
    const ranking = calcularRankingAssiduidade(
      equipe,
      [reg('col-1', '2026-07-01', '08:00')]
    );
    expect(ranking).toHaveLength(1);
    expect(ranking[0].colaboradorId).toBe('col-1');
  });

  it('empate de score desempata por streak e depois por nome', () => {
    const ranking = calcularRankingAssiduidade(
      [
        { id: 'col-2', nome_completo: 'João Santos' },
        { id: 'col-1', nome_completo: 'Ana Silva' },
      ],
      [
        reg('col-2', '2026-07-01', '08:00'),
        reg('col-1', '2026-07-01', '08:00'),
        reg('col-1', '2026-07-02', '08:00'),
      ]
    );
    expect(ranking.map((l) => l.nome)).toEqual(['Ana Silva', 'João Santos']);
  });
});

describe('PontoLeaderboard (UI)', () => {
  it('mostra o ranking com o score real de cada colaborador', () => {
    render(<PontoLeaderboard />);
    expect(screen.getByText('Ranking de Assiduidade')).toBeInTheDocument();
    expect(screen.getByText('Ana Silva')).toBeInTheDocument();
    expect(screen.getByText('João Santos')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
  });

  it('anuncia o total de colaboradores quando não há "eu" identificado', () => {
    render(<PontoLeaderboard />);
    expect(screen.queryByText(/Você está na/)).not.toBeInTheDocument();
  });
});
