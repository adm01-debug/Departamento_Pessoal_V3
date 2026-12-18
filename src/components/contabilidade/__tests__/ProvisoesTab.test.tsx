/**
 * Testes da aba de provisões de 13º e férias.
 *
 * Cobre:
 *  1. Tabela com as linhas gravadas e o total da competência no rodapé.
 *  2. Estado vazio quando a competência não tem provisão.
 *  3. Botão "Calcular provisões" chamando o serviço e recarregando a lista.
 *  4. Falha de leitura exibida na tela, sem derrubar a aba.
 *  5. Sem empresa selecionada não há consulta ao banco.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProvisoesTab } from '@/components/contabilidade/ProvisoesTab';
import { provisoesService } from '@/services/folha/provisoesService';

vi.mock('@/services/folha/provisoesService', async () => {
  const real = await vi.importActual<typeof import('@/services/folha/provisoesService')>(
    '@/services/folha/provisoesService'
  );
  return {
    ...real,
    provisoesService: { listarProvisoes: vi.fn(), calcularProvisoesMensais: vi.fn() },
  };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const listar = provisoesService.listarProvisoes as unknown as ReturnType<typeof vi.fn>;
const calcular = provisoesService.calcularProvisoesMensais as unknown as ReturnType<typeof vi.fn>;

function renderTab(empresaId: string | undefined) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ProvisoesTab empresaId={empresaId} />
    </QueryClientProvider>
  );
}

const LINHAS = [
  {
    id: 'p1',
    colaborador_id: 'c1',
    colaborador_nome: 'Ana Souza',
    competencia: '2026-12',
    valor_13_salario: 250,
    valor_ferias: 333.33,
    encargos_provisao: 203,
    valor_total: 786.33,
  },
  {
    id: 'p2',
    colaborador_id: 'c2',
    colaborador_nome: 'Bruno Lima',
    competencia: '2026-12',
    valor_13_salario: 100,
    valor_ferias: 133.33,
    encargos_provisao: 81.2,
    valor_total: 314.53,
  },
];

describe('ProvisoesTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listar.mockResolvedValue([]);
    calcular.mockResolvedValue(true);
  });

  it('lista as provisões gravadas e totaliza a competência', async () => {
    listar.mockResolvedValue(LINHAS);
    renderTab('emp-1');

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('Bruno Lima')).toBeInTheDocument();
    // 786,33 + 314,53 = 1.100,86
    expect(screen.getByTestId('provisoes-total')).toHaveTextContent('1.100,86');
  });

  it('mostra o estado vazio quando a competência não tem provisão', async () => {
    renderTab('emp-1');
    expect(await screen.findByText(/Nenhuma provisão nesta competência/i)).toBeInTheDocument();
    expect(screen.queryByTestId('provisoes-tabela')).not.toBeInTheDocument();
  });

  it('calcula as provisões e recarrega a lista', async () => {
    const user = userEvent.setup();
    renderTab('emp-1');
    await screen.findByText(/Nenhuma provisão nesta competência/i);

    listar.mockResolvedValue(LINHAS);
    await user.click(screen.getByRole('button', { name: /Calcular provisões/i }));

    await waitFor(() => expect(calcular).toHaveBeenCalledTimes(1));
    expect(calcular.mock.calls[0][0]).toBe('emp-1');
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
  });

  it('exibe a falha de leitura sem derrubar a aba', async () => {
    listar.mockRejectedValue(new Error('permission denied for table provisoes_folha'));
    renderTab('emp-1');
    expect(await screen.findByText(/Falha ao carregar as provisões/i)).toBeInTheDocument();
  });

  it('não consulta o banco sem empresa selecionada', async () => {
    renderTab(undefined);
    expect(await screen.findByText(/Selecione uma empresa/i)).toBeInTheDocument();
    expect(listar).not.toHaveBeenCalled();
  });
});
