import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('framer-motion', () => ({
  motion: {
    tr: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => <tr {...rest}>{children}</tr>,
    div: ({ children, ...rest }: { children?: ReactNode; [key: string]: unknown }) => <div {...rest}>{children}</div>,
  },
}));

vi.mock('@/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children?: ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children?: ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children, asChild }: { children?: ReactNode; asChild?: boolean }) =>
    asChild ? children : <div>{children}</div>,
  TooltipContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

import { ExameTable } from '../exames/ExameTable';
import type { Tables } from '@/integrations/supabase/types';

const FUTURE_DATE = '2099-12-31';
const PAST_DATE = '2020-01-01';

const DATA = [
  {
    id: '1',
    colaborador: { nome_completo: 'Ana Lima' },
    tipo: 'admissional',
    data_exame: '2024-01-10',
    data_validade: FUTURE_DATE,
    resultado: 'apto',
    nome_medico: 'Dr. Silva',
  },
  {
    id: '2',
    colaborador: { nome_completo: 'Bruno Costa' },
    tipo: 'demissional',
    data_exame: '2024-06-01',
    data_validade: PAST_DATE,
    resultado: 'inapto',
    nome_medico: null,
  },
] as unknown as (Tables<'exames'> & { colaborador?: { nome_completo?: string | null } | null })[];

describe('ExameTable', () => {
  it('renders table headers', () => {
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={vi.fn()} />);
    expect(screen.getByText('Colaborador')).toBeInTheDocument();
    expect(screen.getByText('Tipo')).toBeInTheDocument();
    expect(screen.getByText('Resultado')).toBeInTheDocument();
  });

  it('renders colaborador names', () => {
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={vi.fn()} />);
    expect(screen.getAllByText('Ana Lima').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Bruno Costa').length).toBeGreaterThanOrEqual(1);
  });

  it('renders tipo badges', () => {
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={vi.fn()} />);
    expect(screen.getAllByText('Admissional').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Demissional').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Apto badge for apto result', () => {
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={vi.fn()} />);
    expect(screen.getAllByText('Apto').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Inapto badge for inapto result', () => {
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={vi.fn()} />);
    expect(screen.getAllByText('Inapto').length).toBeGreaterThanOrEqual(1);
  });

  it('renders dash for null medico', () => {
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={vi.fn()} />);
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(1);
  });

  it('pede confirmacao antes de chamar onExcluir', async () => {
    const user = userEvent.setup();
    const onExcluir = vi.fn();
    render(<ExameTable data={DATA} onExcluir={onExcluir} onEditar={vi.fn()} />);
    await user.click(screen.getAllByRole('button', { name: 'Excluir' })[0]);
    expect(onExcluir).not.toHaveBeenCalled();
    const botoes = await screen.findAllByRole('button', { name: 'Excluir' });
    await user.click(botoes[botoes.length - 1]);
    expect(onExcluir).toHaveBeenCalledWith('1');
  });

  it('calls onEditar with the row when edit button clicked', async () => {
    const user = userEvent.setup();
    const onEditar = vi.fn();
    render(<ExameTable data={DATA} onExcluir={vi.fn()} onEditar={onEditar} />);
    const editButtons = screen.getAllByRole('button', { name: 'Editar' });
    await user.click(editButtons[0]);
    expect(onEditar).toHaveBeenCalledWith(DATA[0]);
  });
});
