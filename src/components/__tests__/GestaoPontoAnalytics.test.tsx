import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  BarChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Bar: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  PieChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Pie: () => null,
  Cell: () => null,
  Legend: () => null,
  LineChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Line: () => null,
  AreaChart: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  Area: () => null,
  useActiveTooltipCoordinate: () => undefined,
  useActiveTooltipLabel: () => undefined,
}));

vi.mock('framer-motion', () => {
  const MotionStub = ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => (
    <div {...props}>{children}</div>
  );
  return {
    motion: {
      div: MotionStub,
      circle: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => (
        <div {...props}>{children}</div>
      ),
      svg: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => (
        <div {...props}>{children}</div>
      ),
    },
    useInView: () => true,
    useReducedMotion: () => true,
  };
});

// PontoLeaderboard consulta o proprio dado (React Query) e tem teste proprio;
// aqui so interessa o painel de analiticos.
vi.mock('../ponto/PontoLeaderboard', () => ({ PontoLeaderboard: () => <div /> }));

import { GestaoPontoAnalytics } from '../ponto/GestaoPontoAnalytics';
import type { Tables } from '@/integrations/supabase/types';

const DEFAULT_REGISTROS = [
  {
    colaborador_id: 'col-1',
    data: '2026-07-01',
    entrada_1: '08:00',
    saida_1: '17:00',
    horas_trabalhadas: '08:00',
    atraso_minutos: 0,
    saida_intervalo: null,
    retorno_intervalo: null,
  },
  {
    colaborador_id: 'col-1',
    data: '2026-07-02',
    entrada_1: '08:15',
    saida_1: '17:00',
    horas_trabalhadas: '07:45',
    atraso_minutos: 15,
    saida_intervalo: null,
    retorno_intervalo: null,
  },
] as unknown as Tables<'registros_ponto'>[];

describe('GestaoPontoAnalytics', () => {
  it('renders Painel de Gestão Estratégica title', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText('Painel de Gestão Estratégica')).toBeInTheDocument();
  });

  it('renders subtitle text', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText(/Monitoramento preditivo/i)).toBeInTheDocument();
  });

  it('renders IA Monitorando badge', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText('IA Monitorando')).toBeInTheDocument();
  });

  it('renders Custo Projetado label', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText(/Custo Projetado/i)).toBeInTheDocument();
  });

  it('renders Previsão IA badge', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText('Previsão IA')).toBeInTheDocument();
  });

  it('renders with non-empty registros', () => {
    render(<GestaoPontoAnalytics registros={DEFAULT_REGISTROS} />);
    expect(screen.getByText('Painel de Gestão Estratégica')).toBeInTheDocument();
  });

  it('renders MTP 671 reference in subtitle', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getAllByText(/MTP 671/i).length).toBeGreaterThanOrEqual(1);
  });

  it('calcula a taxa de assiduidade a partir dos registros', () => {
    render(<GestaoPontoAnalytics registros={DEFAULT_REGISTROS} />);
    expect(screen.getByText('100.0%')).toBeInTheDocument();
    expect(screen.queryByText(/em relação ao mês anterior/)).not.toBeInTheDocument();
  });

  it('mostra traço na taxa de assiduidade sem registros', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('renders 0h projection when no registros', () => {
    render(<GestaoPontoAnalytics registros={[]} />);
    expect(screen.getByText('0h')).toBeInTheDocument();
  });
});
