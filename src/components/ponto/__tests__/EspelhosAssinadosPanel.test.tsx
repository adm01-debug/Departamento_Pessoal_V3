import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { EspelhosAssinadosPanel } from '../EspelhosAssinadosPanel';

const {
  listarEspelhosAssinados,
  listarRevogacoes,
  listarColaboradoresAtivos,
  verificarEspelho,
  revogarEspelho,
  toastSuccess,
  toastError,
  ESPELHO,
} = vi.hoisted(() => ({
  listarEspelhosAssinados: vi.fn(),
  listarRevogacoes: vi.fn(),
  listarColaboradoresAtivos: vi.fn(),
  verificarEspelho: vi.fn(),
  revogarEspelho: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  ESPELHO: {
    id: 'esp-1',
    empresa_id: 'empresa-1',
    colaborador_id: 'colab-1',
    competencia: '2026-11-01',
    periodo_inicio: '2026-11-01',
    periodo_fim: '2026-11-30',
    total_batidas: 42,
    hash_sha256: 'abcdef0123456789aaaa',
    assinado_em: '2026-12-01T13:00:00.000Z',
    revogado_em: null,
    canonical_json: {},
    arquivo_espelho_url: null,
    assinado_ip: null,
    assinado_por_user_id: 'user-1',
    assinado_user_agent: 'Mozilla/5.0',
    created_at: '2026-12-01T13:00:00.000Z',
    data_assinatura_colaborador: null,
    data_assinatura_rh: null,
    hash_assinatura_colaborador: null,
    hash_assinatura_rh: null,
    saldo_banco_horas_periodo: null,
    status_assinatura: 'pendente',
    total_horas_trabalhadas: null,
  },
}));

vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

// Radix Select não abre no jsdom (sem hasPointerCapture); troca por <select>.
vi.mock('@/components/ui/select', () => {
  const Select = ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: React.ReactNode;
  }) => (
    <select aria-label="Colaborador" value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}>
      <option value="" />
      {children}
    </select>
  );
  return {
    Select,
    SelectTrigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    SelectValue: () => null,
    SelectContent: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    SelectItem: ({ value, children }: { value: string; children?: React.ReactNode }) => (
      <option value={value}>{children}</option>
    ),
  };
});

vi.mock('@/components/ponto/AssinarEspelhoDialog', () => ({
  AssinarEspelhoDialog: ({ colaboradorNome }: { colaboradorNome: string }) => (
    <button data-testid="assinar-dialog">Assinar espelho de {colaboradorNome}</button>
  ),
}));

vi.mock('@/services/ponto/espelhosAssinadosService', async () => {
  const real = await import('@/services/ponto/espelhosAssinadosService');
  return {
    ...real,
    listarEspelhosAssinados,
    listarRevogacoes,
    listarColaboradoresAtivos,
    verificarEspelho,
    revogarEspelho,
  };
});

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <EspelhosAssinadosPanel empresaId="empresa-1" />
    </QueryClientProvider>
  );
}

describe('EspelhosAssinadosPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarEspelhosAssinados.mockResolvedValue([]);
    listarRevogacoes.mockResolvedValue([]);
    listarColaboradoresAtivos.mockResolvedValue([{ id: 'colab-1', nome_completo: 'Ana Souza' }]);
    verificarEspelho.mockResolvedValue({
      espelho_id: 'esp-1',
      integro: true,
      hash_original: 'abcdef0123456789aaaa',
      hash_atual: 'abcdef0123456789aaaa',
      assinado_em: '2026-12-01T13:00:00.000Z',
      total_batidas_original: 42,
      total_batidas_atual: 42,
      revogado: false,
    });
    revogarEspelho.mockResolvedValue(undefined);
  });

  it('mostra o espelho com colaborador, competência, batidas e hash curto', async () => {
    listarEspelhosAssinados.mockResolvedValue([ESPELHO]);
    renderPanel();

    // "Ana Souza" também é opção do select de assinatura; aqui interessa a linha.
    const tabela = await screen.findByTestId('tabela-espelhos-assinados');
    await waitFor(() => expect(within(tabela).getByText('Ana Souza')).toBeInTheDocument());
    expect(screen.getByText('11/2026')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('abcdef012345…')).toBeInTheDocument();
    expect(screen.getByText('Assinado')).toBeInTheDocument();
  });

  it('verificar chama a RPC e mostra que o hash confere', async () => {
    listarEspelhosAssinados.mockResolvedValue([ESPELHO]);
    const user = userEvent.setup();
    renderPanel();

    await waitFor(() => expect(screen.getByTestId('verificar-esp-1')).toBeInTheDocument());
    await user.click(screen.getByTestId('verificar-esp-1'));

    await waitFor(() => expect(verificarEspelho).toHaveBeenCalledWith('esp-1'));
    expect(await screen.findByTestId('integridade-esp-1')).toHaveTextContent('Hash confere');
    expect(toastSuccess).toHaveBeenCalled();
  });

  it('divergência de batidas aparece na linha em vez de passar por íntegro', async () => {
    listarEspelhosAssinados.mockResolvedValue([ESPELHO]);
    verificarEspelho.mockResolvedValue({
      espelho_id: 'esp-1',
      integro: false,
      hash_original: 'a',
      hash_atual: 'b',
      assinado_em: '2026-12-01T13:00:00.000Z',
      total_batidas_original: 42,
      total_batidas_atual: 41,
      revogado: false,
    });
    const user = userEvent.setup();
    renderPanel();

    await waitFor(() => expect(screen.getByTestId('verificar-esp-1')).toBeInTheDocument());
    await user.click(screen.getByTestId('verificar-esp-1'));

    expect(await screen.findByTestId('integridade-esp-1')).toHaveTextContent('42 → 41 batidas');
    expect(toastError).toHaveBeenCalled();
  });

  it('revogação exige motivo com 5 caracteres antes de liberar o botão', async () => {
    listarEspelhosAssinados.mockResolvedValue([ESPELHO]);
    const user = userEvent.setup();
    renderPanel();

    await waitFor(() => expect(screen.getByTestId('revogar-esp-1')).toBeInTheDocument());
    await user.click(screen.getByTestId('revogar-esp-1'));

    const confirmar = await screen.findByTestId('confirmar-revogacao');
    expect(confirmar).toBeDisabled();

    await user.type(screen.getByLabelText(/Motivo/), 'batidas corrigidas');
    expect(confirmar).toBeEnabled();

    await user.click(confirmar);
    await waitFor(() => expect(revogarEspelho).toHaveBeenCalledWith('esp-1', 'batidas corrigidas'));
    expect(toastSuccess).toHaveBeenCalledWith('Assinatura revogada.');
  });

  it('espelho revogado mostra o motivo e não oferece revogar de novo', async () => {
    listarEspelhosAssinados.mockResolvedValue([{ ...ESPELHO, revogado_em: '2026-12-02T10:00:00.000Z' }]);
    listarRevogacoes.mockResolvedValue([
      {
        id: 'rev-1',
        espelho_id: 'esp-1',
        motivo: 'acordo com o colaborador',
        revogado_em: '2026-12-02T10:00:00.000Z',
        revogado_por_user_id: 'user-1',
        ip: null,
        user_agent: null,
      },
    ]);
    renderPanel();

    await waitFor(() => expect(screen.getByText('Revogado')).toBeInTheDocument());
    expect(await screen.findByText('acordo com o colaborador')).toBeInTheDocument();
    expect(screen.queryByTestId('revogar-esp-1')).not.toBeInTheDocument();
  });

  it('não afirma "nenhum espelho" quando a consulta falha', async () => {
    listarEspelhosAssinados.mockRejectedValue(new Error('permission denied'));
    renderPanel();

    await waitFor(() => expect(screen.getByTestId('erro-espelhos-assinados')).toBeInTheDocument());
    expect(screen.queryByText(/Nenhum espelho assinado nesta empresa/)).not.toBeInTheDocument();
  });

  it('empresa sem espelhos convida a assinar o primeiro', async () => {
    renderPanel();
    await waitFor(() => expect(screen.getByText(/Nenhum espelho assinado nesta empresa/)).toBeInTheDocument());
  });

  // O diálogo de assinatura era código morto: importado em PontoPage e nunca
  // renderizado. Aqui ele só aparece com um colaborador real escolhido.
  it('o diálogo de assinatura só aparece com colaborador escolhido', async () => {
    const user = userEvent.setup();
    renderPanel();

    await waitFor(() => expect(screen.getByLabelText('Colaborador')).toBeInTheDocument());
    expect(screen.queryByTestId('assinar-dialog')).not.toBeInTheDocument();

    await waitFor(() => expect(screen.getByRole('option', { name: 'Ana Souza' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Colaborador'), 'colab-1');

    expect(await screen.findByTestId('assinar-dialog')).toHaveTextContent('Assinar espelho de Ana Souza');
  });
});
