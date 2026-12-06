import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TurmaDetalheDialog } from '../TurmaDetalheDialog';
import { montarTurmas, type CursoTurma } from '../turmasDerivacoes';

beforeAll(() => {
  Object.assign(Element.prototype, {
    hasPointerCapture: () => false,
    setPointerCapture: () => undefined,
    releasePointerCapture: () => undefined,
    scrollIntoView: () => undefined,
  });
});

const CURSOS: CursoTurma[] = [
  { id: 'curso-1', nome: 'NR-17 Ergonomia', categoria: 'Segurança do Trabalho', modalidade: 'presencial' },
];

const [TURMA] = montarTurmas(
  [
    {
      id: 'turma-1',
      curso_id: 'curso-1',
      instrutor_id: null,
      data_inicio: '2026-03-10T14:30:00-03:00',
      data_fim: null,
      local_link: 'Sala 2',
      capacidade_maxima: 15,
      status: 'planejado',
    },
  ],
  CURSOS,
  [],
  new Date('2026-03-01T12:00:00-03:00')
);

describe('TurmaDetalheDialog', () => {
  it('não oferece edição quando o chamador não passa onEditar', () => {
    render(<TurmaDetalheDialog turma={TURMA} onOpenChange={vi.fn()} />);
    expect(screen.getByText('NR-17 Ergonomia')).toBeInTheDocument();
    expect(screen.queryByTestId('editar-turma')).not.toBeInTheDocument();
  });

  it('entrega a turma exibida ao clicar em Editar turma', async () => {
    const editar = vi.fn();
    render(<TurmaDetalheDialog turma={TURMA} onOpenChange={vi.fn()} onEditar={editar} />);

    await userEvent.click(screen.getByTestId('editar-turma'));

    expect(editar).toHaveBeenCalledWith(TURMA);
  });
});
