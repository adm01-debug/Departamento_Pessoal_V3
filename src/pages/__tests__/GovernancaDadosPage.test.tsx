import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

const {
  estadoCatalogo,
  estadoAuditoria,
  criarMock,
  atualizarMock,
  excluirMock,
  atualizarAuditoriaMock,
  criarAuditoriaMock,
} = vi.hoisted(() => ({
  estadoCatalogo: { value: {} as Record<string, unknown> },
  estadoAuditoria: { value: {} as Record<string, unknown> },
  criarMock: vi.fn(),
  atualizarMock: vi.fn(),
  excluirMock: vi.fn(),
  atualizarAuditoriaMock: vi.fn(),
  criarAuditoriaMock: vi.fn(),
}));

vi.mock('@/hooks/useDataCatalog', () => ({ useDataCatalog: () => estadoCatalogo.value }));
vi.mock('@/hooks/useAuditConfig', () => ({ useAuditConfig: () => estadoAuditoria.value }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// O Radix não abre portal neste setup de jsdom: o padrão do repo (FeriadosPage)
// é renderizar o conteúdo direto, respeitando o `open` controlado pela página.
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open?: boolean; children?: ReactNode }) => (open ? <div>{children}</div> : null),
  DialogPortal: ({ children }: { children?: ReactNode }) => <>{children}</>,
  DialogTrigger: ({ children }: { children?: ReactNode }) => <>{children}</>,
  DialogContent: ({ children }: { children?: ReactNode }) => <div role="dialog">{children}</div>,
  DialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  DialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ open, children }: { open?: boolean; children?: ReactNode }) => (open ? <div>{children}</div> : null),
  AlertDialogContent: ({ children }: { children?: ReactNode }) => <div role="alertdialog">{children}</div>,
  AlertDialogHeader: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: { children?: ReactNode }) => <h2>{children}</h2>,
  AlertDialogDescription: ({ children }: { children?: ReactNode }) => <p>{children}</p>,
  AlertDialogCancel: ({ children }: { children?: ReactNode }) => <button type="button">{children}</button>,
  AlertDialogAction: ({
    children,
    onClick,
    disabled,
  }: {
    children?: ReactNode;
    onClick?: (ev: { preventDefault: () => void }) => void;
    disabled?: boolean;
  }) => (
    <button type="button" disabled={disabled} onClick={() => onClick?.({ preventDefault: () => undefined })}>
      {children}
    </button>
  ),
}));

import GovernancaDadosPage from '../GovernancaDadosPage';

const ENTRADA_VIVA = {
  id: 'cat-1',
  table_name: 'dp_audit_log',
  column_name: 'ip_address',
  sensitivity: 'confidencial',
  lgpd_category: 'identificacao',
  legal_basis: 'legitimo_interesse',
  data_subject: 'colaborador',
  retention_days: 90,
  encrypted: false,
  masking_rule: '*.*.*.X',
  notes: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  tabelaExiste: true,
};

const ENTRADA_RESIDUO = {
  ...ENTRADA_VIVA,
  id: 'cat-2',
  table_name: 'test_trigger_table',
  column_name: 'col1',
  sensitivity: 'interno',
  lgpd_category: 'teste',
  legal_basis: '',
  retention_days: null,
  masking_rule: null,
  tabelaExiste: false,
};

const CONFIG_AUDITORIA = {
  id: 'ac-1',
  table_name: 'dp_audit_log',
  audit_reads: false,
  audit_writes: true,
  audit_ddl: true,
  enabled: true,
  configured_at: '2026-01-01T00:00:00Z',
  configured_by: 'postgres',
  notes: 'Apenas writes',
};

function catalogoPadrao(extra: Record<string, unknown> = {}) {
  return {
    entradas: [ENTRADA_VIVA, ENTRADA_RESIDUO],
    isLoading: false,
    isError: false,
    erro: null,
    erroPapeis: null,
    refetch: vi.fn(),
    podeEscrever: true,
    criar: criarMock,
    atualizar: atualizarMock,
    excluir: excluirMock,
    isSalvando: false,
    isExcluindo: false,
    ...extra,
  };
}

function auditoriaPadrao(extra: Record<string, unknown> = {}) {
  return {
    configs: [CONFIG_AUDITORIA],
    isLoading: false,
    isError: false,
    erro: null,
    erroPapeis: null,
    refetch: vi.fn(),
    podeEscrever: true,
    criar: criarAuditoriaMock,
    atualizar: atualizarAuditoriaMock,
    isSalvando: false,
    tabelaEmGravacao: undefined,
    ...extra,
  };
}

function renderizar() {
  return render(
    <MemoryRouter>
      <GovernancaDadosPage />
    </MemoryRouter>
  );
}

describe('GovernancaDadosPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    criarMock.mockResolvedValue(undefined);
    atualizarMock.mockResolvedValue(undefined);
    excluirMock.mockResolvedValue(undefined);
    atualizarAuditoriaMock.mockResolvedValue(undefined);
    criarAuditoriaMock.mockResolvedValue(undefined);
    estadoCatalogo.value = catalogoPadrao();
    estadoAuditoria.value = auditoriaPadrao();
  });

  it('lista o catálogo e sinaliza a entrada cuja tabela não existe mais', () => {
    renderizar();

    expect(screen.getByText('dp_audit_log')).toBeInTheDocument();
    expect(screen.getByText('test_trigger_table')).toBeInTheDocument();
    expect(screen.getByText('tabela inexistente')).toBeInTheDocument();
    expect(screen.getByText('Não declarada')).toBeInTheDocument();
    expect(screen.getByText('2 de 2')).toBeInTheDocument();
  });

  it('filtra o catálogo pela busca', () => {
    renderizar();

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'test_trigger' } });

    expect(screen.getByText('1 de 2')).toBeInTheDocument();
    expect(screen.queryByText('dp_audit_log')).not.toBeInTheDocument();
  });

  it('em modo leitura não oferece criar, editar nem excluir', () => {
    estadoCatalogo.value = catalogoPadrao({ podeEscrever: false });
    renderizar();

    expect(screen.getByText(/modo leitura/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nova entrada/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Editar dp_audit_log.ip_address' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Excluir dp_audit_log.ip_address' })).toBeDisabled();
  });

  it('abre o formulário de edição com os valores da entrada e salva', async () => {
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Editar dp_audit_log.ip_address' }));
    expect(screen.getByText('Editar entrada do catálogo')).toBeInTheDocument();
    expect(screen.getByDisplayValue('ip_address')).toBeInTheDocument();
    expect(screen.getByDisplayValue('90')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Retenção (dias)'), { target: { value: '30' } });
    fireEvent.change(screen.getByLabelText(/Justificativa/), {
      target: { value: 'Prazo revisto pelo jurídico em 09/12/2026.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(atualizarMock).toHaveBeenCalledTimes(1));
    expect(atualizarMock).toHaveBeenCalledWith({
      id: 'cat-1',
      valores: expect.objectContaining({
        retention_days: 30,
        retention_days_anterior: 90,
        justificativa: 'Prazo revisto pelo jurídico em 09/12/2026.',
      }),
    });
  });

  it('entrada de tabela viva não é apagada: oferece desativar a auditoria', async () => {
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir dp_audit_log.ip_address' }));
    expect(screen.getByText(/não pode ser apagada/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Excluir' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Desativar auditoria da tabela' }));

    await waitFor(() => expect(atualizarAuditoriaMock).toHaveBeenCalledTimes(1));
    expect(atualizarAuditoriaMock).toHaveBeenCalledWith({
      id: 'ac-1',
      valores: expect.objectContaining({ table_name: 'dp_audit_log', enabled: false, audit_writes: true }),
    });
    expect(excluirMock).not.toHaveBeenCalled();
  });

  it('apaga resíduo de catálogo cuja tabela não existe mais', async () => {
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Excluir test_trigger_table.col1' }));
    expect(screen.getByText(/não existe mais no banco/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(excluirMock).toHaveBeenCalledTimes(1));
    expect(excluirMock).toHaveBeenCalledWith({ id: 'cat-2', tableName: 'test_trigger_table' });
  });

  it('mostra o estado de erro da leitura em vez de tabela vazia', () => {
    estadoCatalogo.value = catalogoPadrao({
      isError: true,
      erro: 'Acesso negado pela política de segurança.',
      entradas: [],
    });
    renderizar();

    expect(screen.getByTestId('estado-erro-consulta')).toBeInTheDocument();
    expect(screen.getByText('Acesso negado pela política de segurança.')).toBeInTheDocument();
  });

  it('mostra o estado vazio quando não há nada catalogado', () => {
    estadoCatalogo.value = catalogoPadrao({ entradas: [] });
    renderizar();

    expect(screen.getByText('Nenhum dado pessoal catalogado encontrado')).toBeInTheDocument();
  });

  it('mostra o estado de carregando, sem afirmar catálogo vazio', () => {
    estadoCatalogo.value = catalogoPadrao({ isLoading: true, entradas: [] });
    renderizar();

    expect(screen.queryByText('dp_audit_log')).not.toBeInTheDocument();
    expect(screen.queryByTestId('estado-erro-consulta')).not.toBeInTheDocument();
    expect(screen.queryByText('Nenhum dado pessoal catalogado encontrado')).not.toBeInTheDocument();
  });

  it('liga a auditoria de leitura da tabela na aba de política', async () => {
    renderizar();

    await userEvent.click(screen.getByRole('tab', { name: 'Política de auditoria' }));
    const chave = await screen.findByLabelText('Auditar leitura em dp_audit_log');
    fireEvent.click(chave);

    await waitFor(() => expect(atualizarAuditoriaMock).toHaveBeenCalledTimes(1));
    expect(atualizarAuditoriaMock).toHaveBeenCalledWith({
      id: 'ac-1',
      valores: {
        table_name: 'dp_audit_log',
        audit_reads: true,
        audit_writes: true,
        audit_ddl: true,
        enabled: true,
        notes: 'Apenas writes',
      },
    });
  });

  it('mostra a retenção do catálogo na política de auditoria', async () => {
    renderizar();

    await userEvent.click(screen.getByRole('tab', { name: 'Política de auditoria' }));
    expect(await screen.findByText('Tabelas auditadas')).toBeInTheDocument();
    // dp_audit_log tem uma coluna catalogada com 90 dias.
    expect(screen.getByText('90')).toBeInTheDocument();
  });
});
