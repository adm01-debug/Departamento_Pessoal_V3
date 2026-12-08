import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const criarMock = vi.fn(() => Promise.resolve());

vi.mock('@/hooks/useAdmissoes', () => ({
  useAdmissoes: vi.fn(() => ({
    criar: criarMock,
    admissoes: [],
    isLoading: false,
  })),
}));

// O componente só importa `DialogHeader`/`DialogTitle` do wrapper; a casca
// (Root/Trigger/Portal/Overlay/Content/Close) vem do `DialogPrimitive` do Radix.
vi.mock('@/components/ui/dialog', () => ({
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    disabled,
    type,
  }: {
    children?: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    type?: 'button' | 'submit' | 'reset';
  }) => (
    <button onClick={onClick} disabled={disabled} type={type}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.ComponentProps<'input'>) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children?: ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children, value }: { children?: ReactNode; value?: string }) => (
    <div data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children }: { children?: ReactNode }) => <button>{children}</button>,
  SelectValue: ({ placeholder }: { children?: ReactNode; placeholder?: string }) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: React.ComponentProps<'textarea'>) => <textarea {...props} />,
}));

import { NovaAdmissaoDialog } from '../admissoes/NovaAdmissaoDialog';

describe('NovaAdmissaoDialog', () => {
  it('renders Nova Admissão trigger button by default', () => {
    render(<NovaAdmissaoDialog />);
    expect(screen.getAllByText('Nova Admissão').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Nova Admissão dialog title', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getAllByText('Nova Admissão').length).toBeGreaterThanOrEqual(1);
  });

  it('renders Nome completo label', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Nome completo/i)).toBeInTheDocument();
  });

  it('renders Cargo label', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/^Cargo \*$/)).toBeInTheDocument();
  });

  it('renders Departamento label', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Departamento/i)).toBeInTheDocument();
  });

  it('renders Salário proposto label', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Salário proposto/i)).toBeInTheDocument();
  });

  it('renders Criar Admissão submit button', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Criar Admissão')).toBeInTheDocument();
  });

  it('renders Cancelar button', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancelar')).toBeInTheDocument();
  });

  it('renders RH department option', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('RH')).toBeInTheDocument();
  });

  it('renders TI department option', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    expect(screen.getByText('TI')).toBeInTheDocument();
  });

  // O Select de Departamento é mockado (só renderiza as opções), então o
  // caminho completo do submit não fecha aqui; a regra de CPF é validada
  // diretamente no `admissaoSchema`, que é o contrato usado pelo formulário.
  it('aceita CPF válido digitado no campo', () => {
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);
    const cpf = screen.getByLabelText(/CPF/i) as HTMLInputElement;
    fireEvent.change(cpf, { target: { value: '529.982.247-25' } });
    expect(cpf.value).toBe('529.982.247-25');
    expect(screen.queryByText(/CPF inválido/i)).not.toBeInTheDocument();
  });

  it('não envia o formulário enquanto os obrigatórios estão vazios', () => {
    criarMock.mockClear();
    render(<NovaAdmissaoDialog open onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByLabelText(/CPF/i), { target: { value: '111.111.111-11' } });
    fireEvent.submit(document.querySelector('form')!);

    expect(criarMock).not.toHaveBeenCalled();
  });

  it('renders custom children as trigger when provided', () => {
    render(
      <NovaAdmissaoDialog>
        <button>Custom Trigger</button>
      </NovaAdmissaoDialog>
    );
    expect(screen.getByText('Custom Trigger')).toBeInTheDocument();
  });
});
