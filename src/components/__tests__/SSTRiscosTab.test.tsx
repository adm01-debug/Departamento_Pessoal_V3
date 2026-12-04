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

vi.mock('@/hooks/useSstRiscos', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useSstRiscos')>('@/hooks/useSstRiscos');
  return {
    ...real,
    useSstRiscos: () => ({
      riscos: [],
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

vi.mock('@/hooks/useLocaisTrabalho', () => ({
  useLocaisTrabalho: () => ({ locais: [{ id: 'loc-1', nome: 'Produção' }] }),
}));

vi.mock('@/contexts', () => ({
  useEmpresa: () => ({ empresaAtual: { id: 'emp-1', nome: 'Promo' } }),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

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

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => Promise.resolve({ data: [{ id: 'loc-1', nome: 'Produção' }], error: null }) }),
    }),
  },
}));

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQuery: () => ({ data: { 'loc-1': 'Produção' } }),
}));

import { SSTRiscosTab } from '../sst/SSTRiscosTab';

describe('SSTRiscosTab — cadastro de riscos (QA-160)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    crudState = {};
  });

  it('mostra o botão "Novo risco" (antes a aba era só leitura)', () => {
    render(<SSTRiscosTab />);
    expect(screen.getByTestId('sst-risco-novo')).toBeInTheDocument();
  });

  it('cadastra o agente e manda a categoria e o local escolhidos', async () => {
    mockCriar.mockResolvedValue({ id: 'r1' });
    render(<SSTRiscosTab />);

    fireEvent.click(screen.getByTestId('sst-risco-novo'));
    fireEvent.change(screen.getByLabelText('Agente'), { target: { value: 'Ruído 89 dB(A)' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(mockCriar).toHaveBeenCalledWith({
        categoria: 'Físico',
        agente: 'Ruído 89 dB(A)',
        local_id: null,
        intensidade_concentracao: null,
        limite_tolerancia: null,
        tecnica_utilizada: null,
      })
    );
  });

  it('não chama o service quando o agente está vazio', async () => {
    render(<SSTRiscosTab />);
    fireEvent.click(screen.getByTestId('sst-risco-novo'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(mockCriar).not.toHaveBeenCalled());
  });

  it('abre a edição já preenchida e salva pelo id', async () => {
    crudState = {
      riscos: [
        {
          id: 'r1',
          empresa_id: 'emp-1',
          categoria: 'Químico',
          agente: 'Vapores orgânicos',
          local_id: 'loc-1',
          intensidade_concentracao: '10 ppm',
          limite_tolerancia: '5 ppm',
          tecnica_utilizada: null,
          created_at: null,
        },
      ],
    };
    mockAtualizar.mockResolvedValue({ id: 'r1' });
    render(<SSTRiscosTab />);

    expect(screen.getByText('Vapores orgânicos (Produção)')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Editar Vapores orgânicos'));
    expect(screen.getByLabelText('Agente')).toHaveValue('Vapores orgânicos');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() =>
      expect(mockAtualizar).toHaveBeenCalledWith({
        id: 'r1',
        data: expect.objectContaining({ agente: 'Vapores orgânicos', local_id: 'loc-1' }),
      })
    );
  });

  it('exclui só depois da confirmação', async () => {
    crudState = {
      riscos: [
        { id: 'r1', empresa_id: 'emp-1', categoria: 'Físico', agente: 'Calor', local_id: null, created_at: null },
      ],
    };
    mockExcluir.mockResolvedValue(undefined);
    render(<SSTRiscosTab />);

    fireEvent.click(screen.getByLabelText('Excluir Calor'));
    expect(mockExcluir).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('sst-risco-excluir-confirmar'));
    await waitFor(() => expect(mockExcluir).toHaveBeenCalledWith('r1'));
  });

  it('mostra o erro da consulta com o botão de tentar novamente', () => {
    crudState = { error: new Error('rls') };
    render(<SSTRiscosTab />);
    expect(screen.getByTestId('sst-riscos-erro')).toBeInTheDocument();
  });
});
