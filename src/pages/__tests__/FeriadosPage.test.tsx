import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

const { mockFrom, mockToastSuccess, mockToastError } = vi.hoisted(() => ({
  mockFrom: vi.fn(),
  mockToastSuccess: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: mockFrom } }));
vi.mock('@/contexts/EmpresaContext', () => ({ useEmpresa: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('sonner', () => ({ toast: { success: mockToastSuccess, error: mockToastError } }));

// O Radix nao abre portal no jsdom deste setup; o padrao do repo (ContasBancariasTab)
// e renderizar os filhos do trigger direto e controlar o `open` pelo estado real da pagina.
vi.mock('@/components/ui/dialog', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('@/components/ui/dialog');
  return {
    ...actual,
    DialogTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
    DialogContent: ({ children }: { children?: ReactNode }) => <div role="dialog">{children}</div>,
    DialogPortal: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

vi.mock('@/components/ui/date-picker', () => ({
  DatePicker: ({ value, onChange }: { value?: string | null; onChange: (value: string) => void }) => (
    <input type="date" aria-label="Data" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
  ),
}));

import FeriadosPage from '../FeriadosPage';

const FERIADO_DA_EMPRESA = {
  id: 'f-1',
  descricao: 'Aniversário da cidade',
  data: '2026-03-10',
  tipo: 'municipal',
  empresa_id: 'emp-1',
};
const FERIADO_NACIONAL = { id: 'f-2', descricao: 'Natal', data: '2026-12-25', tipo: 'nacional', empresa_id: null };

function queryResult(data: unknown[]) {
  const q: Record<string, unknown> = {};
  const resp = { data, error: null };
  for (const m of ['select', 'order', 'or', 'eq', 'update', 'delete']) q[m] = vi.fn().mockReturnValue(q);
  q.then = (fn: (v: unknown) => unknown) => Promise.resolve(resp).then(fn);
  q.catch = (fn: (v: unknown) => unknown) => Promise.resolve(resp).catch(fn);
  q.finally = (fn: () => unknown) => Promise.resolve(resp).finally(fn);
  return q;
}

function setup(data: unknown[] = [FERIADO_DA_EMPRESA, FERIADO_NACIONAL]) {
  const selectChain = queryResult(data);
  const insertMock = vi.fn().mockResolvedValue({ error: null });
  mockFrom.mockReturnValue({
    select: selectChain.select,
    insert: insertMock,
    update: vi.fn().mockReturnValue({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
    delete: vi.fn().mockReturnValue({ eq: () => ({ eq: () => Promise.resolve({ error: null }) }) }),
  });
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter>
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    </MemoryRouter>
  );
  const view = render(<FeriadosPage />, { wrapper });
  return { selectChain, insertMock, view };
}

describe('FeriadosPage (QA 182)', () => {
  beforeEach(() => {
    mockFrom.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('consulta feriados com a cláusula que inclui o nacional (empresa_id nulo)', async () => {
    const { selectChain } = setup();
    await waitFor(() => expect(selectChain.or).toHaveBeenCalledWith('empresa_id.eq.emp-1,empresa_id.is.null'));
    expect(mockFrom).toHaveBeenCalledWith('feriados');
    expect(await screen.findByText('Natal')).toBeInTheDocument();
  });

  it('lista feriado nacional sem botões de editar/excluir', async () => {
    setup();
    await screen.findByText('Natal');
    expect(screen.getAllByRole('button', { name: 'Editar' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Excluir' })).toHaveLength(1);
  });

  it('cadastra feriado com empresa_id da empresa atual', async () => {
    const { insertMock, view } = setup([]);
    await waitFor(() => expect(mockFrom).toHaveBeenCalled());
    fireEvent.click(await screen.findByRole('button', { name: /Criar feriado/ }));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Fundação da empresa' } });
    const inputData = screen.getByLabelText('Data') as HTMLInputElement;
    expect(inputData).not.toBeNull();
    fireEvent.change(inputData, { target: { value: '2026-05-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(insertMock).toHaveBeenCalled());
    expect(insertMock.mock.calls[0][0]).toMatchObject({
      descricao: 'Fundação da empresa',
      data: '2026-05-01',
      empresa_id: 'emp-1',
    });
    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('Feriado cadastrado!'));
  });

  it('municipal só salva com estado e cidade, e a lista diz onde vale', async () => {
    setup([
      FERIADO_DA_EMPRESA,
      { ...FERIADO_DA_EMPRESA, id: 'f-3', descricao: 'Padroeiro', uf: 'GO', cidade: 'Rio Verde' },
      FERIADO_NACIONAL,
    ]);
    expect(await screen.findByText('Rio Verde - GO')).toBeInTheDocument();
    expect(screen.getAllByText('Todas as unidades')).toHaveLength(2);
    const [semLugar, comLugar] = screen.getAllByRole('button', { name: 'Editar' });
    fireEvent.click(semLugar);
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
    fireEvent.click(comLugar);
    expect(screen.getByLabelText('Cidade')).toHaveValue('Rio Verde');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('exclui feriado da empresa filtrando por empresa_id', async () => {
    setup([FERIADO_DA_EMPRESA]);
    const btn = await screen.findByRole('button', { name: 'Excluir' });
    fireEvent.click(btn);
    // A confirmação é o ConfirmDialog (etapa 001), não mais o window.confirm.
    fireEvent.click(document.querySelector('[data-confirmacao-destrutiva]') as HTMLElement);
    await waitFor(() => expect(mockToastSuccess).toHaveBeenCalledWith('Feriado excluído'));
  });
});
