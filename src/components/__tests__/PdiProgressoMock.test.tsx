import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * Garantias do mock visual de progresso do PDI (src/components/avaliacao/pdiProgressoMock.ts):
 *  1. nunca substitui progresso REAL — plano com percentual no banco mostra o número do banco;
 *  2. fica desligado fora de DEV com VITE_PDI_MOCK=true (inclusive em teste/produção);
 *  3. quando ligado, o card deixa explícito que o número é simulado.
 */

const estado = vi.hoisted(() => ({
  mockAtivo: false,
  valor: null as null | { percent: number; label: string; tone: string; tinta: string; hint: string },
}));

vi.mock('@/components/avaliacao/pdiProgressoMock', () => ({
  MOCK_PROGRESSO_PDI_ATIVO: estado.mockAtivo,
  getMockPdiProgress: () => estado.valor,
}));

import { PdiCard } from '@/components/avaliacao/PdiCard';
import { derivarPdi, type ColaboradorPdi } from '@/components/avaliacao/pdiComum';

const AGORA = new Date('2026-06-15T12:00:00').getTime();

function item(progresso: number | null) {
  const colaboradores: ColaboradorPdi[] = [
    { id: 'c1', nome_completo: 'Carlos Lima', cargo: 'Dev', departamento: 'TI', foto_url: null },
  ];
  return derivarPdi(
    {
      id: 'p1',
      colaborador_id: 'c1',
      titulo: 'Trilha de Arquitetura Frontend',
      competencia_foco: 'Arquitetura',
      acao_desenvolvimento: 'Curso + mentoria.',
      prazo: '2026-07-30',
      status: 'em_andamento',
      comentarios: null,
      created_at: '2026-05-01T10:00:00',
      updated_at: '2026-06-01T10:00:00',
      colaborador: { nome_completo: 'Carlos Lima' },
      progresso,
    },
    colaboradores,
    AGORA
  );
}

describe('PdiCard — mock visual de progresso', () => {
  it('mostra o progresso REAL do banco quando o plano já está acompanhado', () => {
    estado.mockAtivo = true;
    estado.valor = {
      percent: 75,
      label: '75% concluído',
      tone: 'bg-primary',
      tinta: 'text-primary',
      hint: 'andamento simulado',
    };
    render(<PdiCard item={item(30)} />);
    expect(screen.getByText('30%')).toBeInTheDocument();
    expect(screen.queryByText('75%')).not.toBeInTheDocument();
  });

  it('com o mock ligado e o plano sem progresso, exibe o valor simulado e o rótulo de simulação', () => {
    estado.mockAtivo = true;
    estado.valor = {
      percent: 75,
      label: '75% concluído',
      tone: 'bg-primary',
      tinta: 'text-primary',
      hint: 'andamento simulado',
    };
    render(<PdiCard item={item(null)} />);
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('andamento simulado')).toBeInTheDocument();
  });

  it('com o mock desligado, plano sem progresso volta ao estado honesto', () => {
    estado.mockAtivo = false;
    estado.valor = null;
    render(<PdiCard item={item(null)} />);
    expect(screen.getByText('Progresso não acompanhado')).toBeInTheDocument();
  });
});
