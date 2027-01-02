import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, disabled, onClick }: { children?: ReactNode; disabled?: boolean; onClick?: () => void }) => (
    <button disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.ComponentProps<'input'>) => <input {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: { children?: ReactNode }) => <label>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: React.ComponentProps<'textarea'>) => <textarea {...props} />,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange }: { checked?: boolean; onCheckedChange?: (checked: boolean) => void }) => (
    <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} />
  ),
}));

vi.mock('@/components/ui/spinner', () => ({
  Spinner: () => <div data-testid="spinner" />,
}));

vi.mock('@/hooks/useDepartamentos', () => ({
  useDepartamentos: vi.fn(() => ({
    criar: vi.fn(),
    atualizar: vi.fn(),
    departamentos: [],
  })),
}));

vi.mock('@/hooks/useColaboradores', () => ({
  useColaboradores: vi.fn(() => ({ colaboradores: [] })),
}));

function extrair(children: ReactNode) {
  let trigger: string | undefined;
  let placeholder: string | undefined;
  const items: Array<[string, string]> = [];
  const visit = (node: ReactNode) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node || typeof node !== 'object') return;
    const el = node as { type?: unknown; props?: Record<string, unknown> };
    const props = el.props ?? {};
    if (props.id) trigger = String(props.id);
    if (props.placeholder) placeholder = String(props.placeholder);
    if (typeof props.value === 'string' && props.children !== undefined && typeof props.children !== 'object') {
      items.push([props.value, String(props.children)]);
    }
    if (props.children) visit(props.children as ReactNode);
  };
  visit(children);
  return { trigger, placeholder, items };
}

vi.mock('@/components/ui/select', () => ({
  Select: ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: ReactNode;
  }) => {
    const { trigger, placeholder, items } = extrair(children);
    const opcoes: Array<[string, string]> = items.length ? items : [['', placeholder ?? '']];
    return (
      <select data-trigger={trigger} value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}>
        {opcoes.map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </select>
    );
  },
  SelectTrigger: ({ id }: { id?: string }) => <span data-trigger={id} />,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ value, children }: { value: string; children?: ReactNode }) => (
    <option value={value}>{children}</option>
  ),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/services/departamentoService', () => ({
  departamentoService: { contarColaboradoresVinculados: vi.fn() },
}));

import { toast } from 'sonner';
import { useDepartamentos } from '@/hooks/useDepartamentos';
import { useColaboradores } from '@/hooks/useColaboradores';
import { departamentoService } from '@/services/departamentoService';

import { NovoDepartamentoDialog } from '../departamentos/NovoDepartamentoDialog';

describe('NovoDepartamentoDialog', () => {
  it('renders Novo Departamento title when no departamento prop', () => {
    render(<NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Novo Departamento')).toBeInTheDocument();
  });

  it('renders Editar Departamento title when departamento provided', () => {
    render(
      <NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} departamento={{ id: 'd1', nome: 'RH', ativo: true }} />
    );
    expect(screen.getByText('Editar Departamento')).toBeInTheDocument();
  });

  it('renders description text', () => {
    render(<NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Cadastre uma unidade/i)).toBeInTheDocument();
  });

  it('renders Nome label', () => {
    render(<NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Nome *')).toBeInTheDocument();
  });

  it('renders Cancelar button', () => {
    render(<NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Cancelar/i })).toBeInTheDocument();
  });

  it('renders Criar Departamento button when new', () => {
    render(<NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: /Criar Departamento/i })).toBeInTheDocument();
  });

  it('renders Salvar button when editing', () => {
    render(
      <NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} departamento={{ id: 'd1', nome: 'RH', ativo: true }} />
    );
    expect(screen.getByRole('button', { name: /Salvar/i })).toBeInTheDocument();
  });

  it('renders Departamento ativo switch label', () => {
    render(<NovoDepartamentoDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Departamento ativo')).toBeInTheDocument();
  });

  describe('inativação', () => {
    function setup(vinculados: number) {
      const atualizar = vi.fn().mockResolvedValue({});
      vi.mocked(useDepartamentos).mockReturnValue({
        criar: vi.fn(),
        atualizar,
        empresaId: 'emp-1',
        departamentos: [],
      } as unknown as ReturnType<typeof useDepartamentos>);
      vi.mocked(departamentoService.contarColaboradoresVinculados).mockResolvedValue(vinculados);
      const onOpenChange = vi.fn();
      render(
        <NovoDepartamentoDialog
          open={true}
          onOpenChange={onOpenChange}
          departamento={{ id: 'd1', nome: 'RH', ativo: true }}
        />
      );
      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
      return { atualizar, onOpenChange };
    }

    it('bloqueia a inativação quando há colaboradores vinculados', async () => {
      const { atualizar, onOpenChange } = setup(3);
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('3 colaborador(es)')));
      expect(departamentoService.contarColaboradoresVinculados).toHaveBeenCalledWith('RH', 'emp-1');
      expect(atualizar).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('inativa quando não há colaboradores vinculados', async () => {
      const { atualizar, onOpenChange } = setup(0);
      await waitFor(() =>
        expect(atualizar).toHaveBeenCalledWith({
          id: 'd1',
          data: {
            nome: 'RH',
            ativo: false,
            departamento_pai_id: null,
            gestor_id: null,
            responsavel_id: null,
          },
        })
      );
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });

  describe('hierarquia (E069)', () => {
    const lista = [
      { id: 'd1', nome: 'Diretoria', ativo: true },
      { id: 'd2', nome: 'RH', ativo: true, departamento_pai_id: 'd1' },
      { id: 'd3', nome: 'Recrutamento', ativo: true, departamento_pai_id: 'd2' },
      { id: 'd4', nome: 'Financeiro', ativo: true },
    ];

    function mockLista() {
      vi.mocked(useColaboradores).mockReturnValue({ colaboradores: [] } as unknown as ReturnType<
        typeof useColaboradores
      >);
      const atualizar = vi.fn().mockResolvedValue({});
      const criar = vi.fn().mockResolvedValue({});
      vi.mocked(useDepartamentos).mockReturnValue({
        criar,
        atualizar,
        empresaId: 'emp-1',
        departamentos: lista,
      } as unknown as ReturnType<typeof useDepartamentos>);
      return { atualizar, criar };
    }

    it('oferece departamentos pai e exclui o próprio e seus subordinados', () => {
      mockLista();
      render(
        <NovoDepartamentoDialog
          open={true}
          onOpenChange={vi.fn()}
          departamento={{ id: 'd2', nome: 'RH', ativo: true, departamento_pai_id: 'd1' }}
        />
      );
      const opcoes = Array.from(screen.getAllByRole('option')).map((o) => o.textContent);
      expect(opcoes).toContain('Diretoria');
      expect(opcoes).toContain('Financeiro');
      expect(opcoes).not.toContain('RH');
      expect(opcoes).not.toContain('Recrutamento');
    });

    it('grava o pai escolhido e trata "nenhum" como nulo', async () => {
      const { criar } = mockLista();
      const onOpenChange = vi.fn();
      render(<NovoDepartamentoDialog open={true} onOpenChange={onOpenChange} />);
      vi.mocked(useColaboradores).mockReturnValue({
        colaboradores: [{ id: 'c9', nome_completo: 'Ana Souza' }],
      } as unknown as ReturnType<typeof useColaboradores>);
      fireEvent.change(document.getElementById('novo-dep-nome')!, { target: { value: 'Compras' } });
      const selects = screen.getAllByRole('combobox');
      fireEvent.change(selects[0], { target: { value: 'd4' } });
      fireEvent.change(selects[1], { target: { value: 'c9' } });
      fireEvent.click(screen.getByRole('button', { name: /Criar Departamento/i }));
      await waitFor(() =>
        expect(criar).toHaveBeenCalledWith({
          nome: 'Compras',
          ativo: true,
          departamento_pai_id: 'd4',
          gestor_id: 'c9',
          responsavel_id: null,
        })
      );
    });

    it('mantém o pai atual ao salvar sem trocar', async () => {
      const { atualizar } = mockLista();
      render(
        <NovoDepartamentoDialog
          open={true}
          onOpenChange={vi.fn()}
          departamento={{ id: 'd2', nome: 'RH', ativo: true, departamento_pai_id: 'd1' }}
        />
      );
      fireEvent.click(screen.getByRole('button', { name: /Salvar/i }));
      await waitFor(() =>
        expect(atualizar).toHaveBeenCalledWith({
          id: 'd2',
          data: {
            nome: 'RH',
            ativo: true,
            departamento_pai_id: 'd1',
            gestor_id: null,
            responsavel_id: null,
          },
        })
      );
    });
  });
});
