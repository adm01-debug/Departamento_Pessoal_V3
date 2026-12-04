import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: { children?: ReactNode; [key: string]: unknown }) => <div {...props}>{children}</div>,
  },
  useReducedMotion: () => true,
}));

const mockCriar = vi.fn();
const mockAtualizar = vi.fn();
const mockExcluir = vi.fn();
const mockRefetch = vi.fn();
let crudState: Record<string, unknown> = {};

vi.mock('@/hooks/useSstProgramas', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useSstProgramas')>('@/hooks/useSstProgramas');
  return {
    ...real,
    useSstProgramas: () => ({
      programas: [],
      isLoading: false,
      error: null,
      refetch: mockRefetch,
      criar: mockCriar,
      atualizar: mockAtualizar,
      excluir: mockExcluir,
      isCreating: false,
      isUpdating: false,
      isDeleting: false,
      ...crudState,
    }),
  };
});

vi.mock('@/contexts', () => ({
  useEmpresa: () => ({ empresaAtual: { id: 'emp-1', nome: 'Promo' } }),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const mockUpload = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { storage: { from: () => ({ upload: mockUpload }) } },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open?: boolean; children?: ReactNode }) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ value }: { value?: string }) => <div data-testid="select" data-value={value} />,
  SelectTrigger: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectValue: () => null,
  SelectContent: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
}));

const programaBase = {
  id: 'p1',
  empresa_id: 'emp-1',
  tipo: 'PCMSO',
  titulo: 'PCMSO 2026',
  data_emissao: '2026-01-10',
  data_validade: '2099-01-10',
  responsavel_tecnico: 'Dra. Ana',
  registro_profissional: 'CRM 123',
  versao: 1,
  arquivo_url: 'emp-1/pcmso/a.pdf',
  gerado_por: null,
  hash_sha256: null,
  status: 'vigente',
  metadata: {},
  created_at: null,
  updated_at: null,
};

/**
 * O `Input type="date"` do app vira `DatePicker` (botao + popover). Aqui ele
 * vira um botao que emite a data fixa do teste, para exercitar o `salvar`.
 */
const DATA_SELECIONADA = '2027-05-01';
vi.mock('@/components/ui/input', async () => {
  const React = await import('react');
  return {
    Input: (props: Record<string, unknown>) => {
      if (props.type === 'date') {
        const onChange = props.onChange as ((e: { target: { value: string } }) => void) | undefined;
        return React.createElement(
          'button',
          {
            type: 'button',
            'aria-label': props.id,
            onClick: () => onChange?.({ target: { value: DATA_SELECIONADA } }),
          },
          String(props.value ?? '')
        );
      }
      return React.createElement('input', props);
    },
  };
});

function escolherData(label: string) {
  fireEvent.click(screen.getByLabelText(label));
}

import { SSTProgramasTab } from '../sst/SSTProgramasTab';

describe('SSTProgramasTab — laudo externo (QA-162)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    crudState = {};
  });

  it('oferece "Registrar programa" (antes a aba só abria o arquivo)', () => {
    render(<SSTProgramasTab />);
    expect(screen.getByTestId('sst-programa-novo')).toBeInTheDocument();
  });

  it('registra programa sem arquivo com os campos digitados', async () => {
    mockCriar.mockResolvedValue({ id: 'p2' });
    render(<SSTProgramasTab />);

    fireEvent.click(screen.getByTestId('sst-programa-novo'));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'LTCAT Matriz' } });
    escolherData('prog-validade');
    fireEvent.click(screen.getByTestId('sst-programa-salvar'));

    await waitFor(() => expect(mockCriar).toHaveBeenCalled());
    expect(mockCriar).toHaveBeenCalledWith(
        expect.objectContaining({
          tipo: 'PCMSO',
          titulo: 'LTCAT Matriz',
          data_validade: DATA_SELECIONADA,
          versao: 1,
          arquivo_url: null,
        })
    );
  });

  it('recusa salvar sem título ou sem validade', async () => {
    render(<SSTProgramasTab />);
    fireEvent.click(screen.getByTestId('sst-programa-novo'));
    fireEvent.click(screen.getByTestId('sst-programa-salvar'));
    await waitFor(() => expect(mockCriar).not.toHaveBeenCalled());
  });

  it('sobe o arquivo no bucket sst-programas sob o path da empresa e grava a chave', async () => {
    mockUpload.mockResolvedValue({ error: null });
    mockCriar.mockResolvedValue({ id: 'p3' });
    render(<SSTProgramasTab />);

    fireEvent.click(screen.getByTestId('sst-programa-novo'));
    fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'PPP' } });
    escolherData('prog-validade');
    const input = screen.getByLabelText('Arquivo (PDF)') as HTMLInputElement;
    const file = new File(['pdf'], 'Laudo São José.pdf', { type: 'application/pdf' });
    fireEvent.change(input, { target: { files: [file] } });
    fireEvent.click(screen.getByTestId('sst-programa-salvar'));

    await waitFor(() => expect(mockUpload).toHaveBeenCalled());
    const [path] = mockUpload.mock.calls[0] as [string, File];
    expect(path.startsWith('emp-1/pcmso/')).toBe(true);
    expect(path).toContain('Laudo_Sao_Jose.pdf');
    await waitFor(() =>
      expect(mockCriar).toHaveBeenCalledWith(expect.objectContaining({ arquivo_url: path }))
    );
  });

  it('não oferece editar/excluir para laudo gerado pelo sistema', () => {
    crudState = { programas: [{ ...programaBase, gerado_por: 'user-1' }] };
    render(<SSTProgramasTab />);
    expect(screen.queryByLabelText('Editar PCMSO 2026')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Excluir PCMSO 2026')).not.toBeInTheDocument();
    expect(screen.getByText('Gerado pelo sistema')).toBeInTheDocument();
  });

  it('edita e exclui laudo externo', async () => {
    crudState = { programas: [programaBase] };
    mockAtualizar.mockResolvedValue({ id: 'p1' });
    mockExcluir.mockResolvedValue(undefined);
    render(<SSTProgramasTab />);

    fireEvent.click(screen.getByLabelText('Editar PCMSO 2026'));
    expect(screen.getByLabelText('Título')).toHaveValue('PCMSO 2026');
    fireEvent.click(screen.getByTestId('sst-programa-salvar'));
    await waitFor(() =>
      expect(mockAtualizar).toHaveBeenCalledWith({ id: 'p1', data: expect.objectContaining({ titulo: 'PCMSO 2026' }) })
    );

    fireEvent.click(screen.getByLabelText('Excluir PCMSO 2026'));
    expect(mockExcluir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('sst-programa-excluir-confirmar'));
    await waitFor(() => expect(mockExcluir).toHaveBeenCalledWith('p1'));
  });

  it('mostra o erro da consulta com tentar novamente', () => {
    crudState = { error: new Error('rls') };
    render(<SSTProgramasTab />);
    expect(screen.getByTestId('sst-programas-erro')).toBeInTheDocument();
  });
});
