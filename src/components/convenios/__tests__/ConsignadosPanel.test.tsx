import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConsignadosPanel } from '../ConsignadosPanel';

const {
  listarConsignados,
  listarColaboradoresParaConsignado,
  listarConveniosAtivos,
  registrarParcelaPaga,
  alterarStatusConsignado,
  contratarConsignado,
  toastSuccess,
  toastError,
  CONTRATO,
} = vi.hoisted(() => ({
  listarConsignados: vi.fn(),
  listarColaboradoresParaConsignado: vi.fn(),
  listarConveniosAtivos: vi.fn(),
  registrarParcelaPaga: vi.fn(),
  alterarStatusConsignado: vi.fn(),
  contratarConsignado: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  CONTRATO: {
    id: 'emp-1',
    empresa_id: 'empresa-1',
    colaborador_id: 'colab-1',
    colaborador_nome: 'Ana Souza',
    valor_total: 6000,
    valor_parcela: 250,
    numero_parcelas: 24,
    parcelas_pagas: 6,
    data_inicio: '2026-01-10',
    taxa_juros: 1.8,
    instituicao_financeira: 'Banco X',
    status: 'ativo',
    observacoes: null,
    created_at: '2026-01-10T12:00:00.000Z',
    updated_at: '2026-01-10T12:00:00.000Z',
  },
}));

vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

// Radix Select não abre no jsdom (sem hasPointerCapture); troca por <select>.
// O `id`/`aria-label` ficam no SelectTrigger, então o mock os copia do filho —
// sem isso os dois selects da tela ficariam indistinguíveis no teste.
vi.mock('@/components/ui/select', async () => {
  const React = await import('react');
  const Select = ({
    value,
    onValueChange,
    children,
  }: {
    value?: string;
    onValueChange?: (v: string) => void;
    children?: React.ReactNode;
  }) => {
    let rotulo: string | undefined;
    let id: string | undefined;
    React.Children.forEach(children, (filho) => {
      if (!React.isValidElement(filho)) return;
      const props = filho.props as { id?: string; 'aria-label'?: string };
      if (props['aria-label']) rotulo = props['aria-label'];
      if (props.id) id = props.id;
    });
    return (
      <select id={id} aria-label={rotulo} value={value ?? ''} onChange={(e) => onValueChange?.(e.target.value)}>
        <option value="" />
        {children}
      </select>
    );
  };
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

vi.mock('@/services/consignadoService', async () => {
  const real = await import('@/services/consignadoService');
  return {
    ...real,
    listarConsignados,
    listarColaboradoresParaConsignado,
    listarConveniosAtivos,
    registrarParcelaPaga,
    alterarStatusConsignado,
  };
});

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { contratarConsignado },
}));

function renderPanel(podeGerir = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ConsignadosPanel empresaId="empresa-1" podeGerir={podeGerir} />
    </QueryClientProvider>
  );
}

describe('ConsignadosPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarConsignados.mockResolvedValue([CONTRATO]);
    listarColaboradoresParaConsignado.mockResolvedValue([
      { id: 'colab-1', nome_completo: 'Ana Souza', salario_base: 3000 },
    ]);
    listarConveniosAtivos.mockResolvedValue([{ id: 'conv-1', nome: 'Convênio A' }]);
    registrarParcelaPaga.mockResolvedValue(undefined);
    alterarStatusConsignado.mockResolvedValue(undefined);
    contratarConsignado.mockResolvedValue({
      success: true,
      id: 'emp-9',
      parcela_centavos: 25000,
      valor_total_centavos: 600000,
    });
  });

  it('mostra contrato com parcela, progresso e situação', async () => {
    renderPanel();
    const tabela = await screen.findByTestId('tabela-consignados');
    expect(within(tabela).getByText('Ana Souza')).toBeInTheDocument();
    expect(within(tabela).getByText('Banco X')).toBeInTheDocument();
    expect(screen.getByTestId('parcelas-emp-1')).toHaveTextContent('6/24 (25%)');
    expect(within(tabela).getByText('Ativo')).toBeInTheDocument();
  });

  it('registrar parcela chama o serviço com o contrato da linha', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByTestId('pagar-emp-1'));
    await waitFor(() => expect(registrarParcelaPaga).toHaveBeenCalledWith(expect.objectContaining({ id: 'emp-1' })));
    expect(toastSuccess).toHaveBeenCalledWith('Parcela registrada.');
  });

  it('suspender e cancelar mudam a situação', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByTestId('suspender-emp-1'));
    await waitFor(() => expect(alterarStatusConsignado).toHaveBeenCalledWith('emp-1', 'suspenso'));
    // E116: cancelar pede confirmação antes de gravar.
    await user.click(screen.getByTestId('cancelar-emp-1'));
    expect(alterarStatusConsignado).not.toHaveBeenCalledWith('emp-1', 'cancelado');
    await user.click(await screen.findByRole('button', { name: /cancelar consignado/i }));
    await waitFor(() => expect(alterarStatusConsignado).toHaveBeenCalledWith('emp-1', 'cancelado'));
  });

  // A parcela é cálculo do servidor: a tela manda principal, taxa e prazo.
  it('contratação manda só principal, taxa e prazo para a edge', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByTestId('novo-consignado'));

    await waitFor(() => expect(screen.getByRole('option', { name: 'Ana Souza' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Colaborador'), 'colab-1');
    await user.type(screen.getByLabelText('Instituição financeira'), 'Banco Y');
    await user.type(screen.getByLabelText('Valor (R$)'), '5.000,00');
    await user.type(screen.getByLabelText('Taxa % / mês'), '1,8');
    await user.type(screen.getByLabelText('Prazo (meses)'), '24');
    await user.click(screen.getByTestId('confirmar-consignado'));

    await waitFor(() =>
      expect(contratarConsignado).toHaveBeenCalledWith({
        empresaId: 'empresa-1',
        colaboradorId: 'colab-1',
        convenioId: null,
        instituicaoFinanceira: 'Banco Y',
        valorPrincipalCentavos: 500000,
        taxaJurosMensal: 1.8,
        prazoMeses: 24,
        observacoes: undefined,
        // A chave é gerada por intenção (uuid normalizado), então o valor muda
        // a cada execução; o que importa é o contrato de formato do helper
        // server-side (_shared/idempotency.ts: 16..128 de [A-Za-z0-9._~:-]).
        // Sem ela, a RPC só tem advisory lock contra pedidos SIMULTÂNEOS e um
        // retry pós-commit contrataria um segundo empréstimo.
        idempotencyKey: expect.stringMatching(/^[A-Za-z0-9._~:-]{16,128}$/),
      })
    );
    expect(toastSuccess).toHaveBeenCalledWith(expect.stringContaining('250,00'));
  });

  it('dois cliques em Contratar mandam a MESMA chave de idempotência', async () => {
    // É o caso que a edge precisa distinguir: o segundo clique não pode virar
    // um segundo empréstimo. Mesma intenção (formulário intocado) = mesma chave.
    const user = userEvent.setup();
    contratarConsignado.mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve({ id: 'e1', parcela_centavos: 25000 }), 20))
    );
    renderPanel();

    await user.click(await screen.findByTestId('novo-consignado'));
    await waitFor(() => expect(screen.getByRole('option', { name: 'Ana Souza' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Colaborador'), 'colab-1');
    await user.type(screen.getByLabelText('Instituição financeira'), 'Banco Y');
    await user.type(screen.getByLabelText('Valor (R$)'), '5.000,00');
    await user.type(screen.getByLabelText('Taxa % / mês'), '1,8');
    await user.type(screen.getByLabelText('Prazo (meses)'), '24');

    const botao = screen.getByTestId('confirmar-consignado');
    await user.click(botao);
    await user.click(botao);

    await waitFor(() => expect(contratarConsignado).toHaveBeenCalled());
    const chaves = contratarConsignado.mock.calls.map(
      (c: unknown[]) => (c[0] as { idempotencyKey: string }).idempotencyKey
    );
    expect(new Set(chaves).size).toBe(1);
  });

  it('mostra a margem comprometida do colaborador escolhido', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByTestId('novo-consignado'));
    await waitFor(() => expect(screen.getByRole('option', { name: 'Ana Souza' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Colaborador'), 'colab-1');
    // 35% de 3.000 = 1.050; comprometida 250; livre 800.
    const margem = await screen.findByTestId('margem-consignado');
    expect(margem).toHaveTextContent('1.050,00');
    expect(margem).toHaveTextContent('250,00');
    expect(margem).toHaveTextContent('800,00');
  });

  it('prazo fora de 1-84 não chega na edge', async () => {
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByTestId('novo-consignado'));
    await waitFor(() => expect(screen.getByRole('option', { name: 'Ana Souza' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Colaborador'), 'colab-1');
    await user.type(screen.getByLabelText('Instituição financeira'), 'Banco Y');
    await user.type(screen.getByLabelText('Valor (R$)'), '1.000,00');
    await user.type(screen.getByLabelText('Taxa % / mês'), '1');
    await user.type(screen.getByLabelText('Prazo (meses)'), '120');
    await user.click(screen.getByTestId('confirmar-consignado'));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('O prazo deve ser de 1 a 84 meses.'));
    expect(contratarConsignado).not.toHaveBeenCalled();
  });

  it('recusa da edge aparece como erro, sem fingir sucesso', async () => {
    contratarConsignado.mockRejectedValue(new Error('Parcela excede a margem consignável de 35% do salário'));
    const user = userEvent.setup();
    renderPanel();
    await user.click(await screen.findByTestId('novo-consignado'));
    await waitFor(() => expect(screen.getByRole('option', { name: 'Ana Souza' })).toBeInTheDocument());
    await user.selectOptions(screen.getByLabelText('Colaborador'), 'colab-1');
    await user.type(screen.getByLabelText('Instituição financeira'), 'Banco Y');
    await user.type(screen.getByLabelText('Valor (R$)'), '50.000,00');
    await user.type(screen.getByLabelText('Taxa % / mês'), '1,8');
    await user.type(screen.getByLabelText('Prazo (meses)'), '24');
    await user.click(screen.getByTestId('confirmar-consignado'));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining('margem consignável')));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('não afirma "nenhum empréstimo" quando a consulta falha', async () => {
    listarConsignados.mockRejectedValue(new Error('permission denied'));
    renderPanel();
    await waitFor(() => expect(screen.getByTestId('erro-consignados')).toBeInTheDocument());
    expect(screen.queryByText(/Nenhum empréstimo consignado/)).not.toBeInTheDocument();
  });

  it('sem permissão de RH a tela é só leitura', async () => {
    renderPanel(false);
    await screen.findByTestId('tabela-consignados');
    expect(screen.queryByTestId('novo-consignado')).not.toBeInTheDocument();
    expect(screen.queryByTestId('pagar-emp-1')).not.toBeInTheDocument();
  });
});
