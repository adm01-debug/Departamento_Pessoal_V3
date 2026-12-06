import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TrilhaAcessoPiiTab } from '../TrilhaAcessoPiiTab';

const { listarAcessosPii, listarSuspeitosPii, listarOperadores, EVENTO } = vi.hoisted(() => ({
  listarAcessosPii: vi.fn(),
  listarSuspeitosPii: vi.fn(),
  listarOperadores: vi.fn(),
  EVENTO: {
    id: 'ev-1',
    user_id: 'user-1',
    empresa_id: 'empresa-1',
    tabela: 'colaboradores',
    acao: 'export',
    registro_id: 'colab-9',
    registro_count: 120,
    ip: '203.0.113.7',
    user_agent: 'Mozilla/5.0',
    created_at: '2026-12-01T13:00:00.000Z',
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('@/services/lgpd/trilhaAcessoPiiService', async () => {
  const real = await import('@/services/lgpd/trilhaAcessoPiiService');
  return { ...real, listarAcessosPii, listarSuspeitosPii, listarOperadores };
});

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TrilhaAcessoPiiTab />
    </QueryClientProvider>
  );
}

describe('TrilhaAcessoPiiTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarAcessosPii.mockResolvedValue([]);
    listarSuspeitosPii.mockResolvedValue([]);
    listarOperadores.mockResolvedValue([{ userId: 'user-1', nome: 'Ana Souza' }]);
  });

  it('mostra o evento com operador, ação em PT-BR, tabela e IP', async () => {
    listarAcessosPii.mockResolvedValue([EVENTO]);
    renderTab();

    await waitFor(() => expect(screen.getByText('Ana Souza')).toBeInTheDocument());
    expect(screen.getByText('Exportação')).toBeInTheDocument();
    expect(screen.getByText('colaboradores')).toBeInTheDocument();
    expect(screen.getByText('203.0.113.7')).toBeInTheDocument();
    expect(screen.getByText('120')).toBeInTheDocument();
  });

  it('lê a trilha da empresa selecionada dentro de um período', async () => {
    renderTab();
    await waitFor(() => expect(listarAcessosPii).toHaveBeenCalled());
    const [empresaId, filtro] = listarAcessosPii.mock.calls[0];
    expect(empresaId).toBe('empresa-1');
    expect(filtro.de).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(filtro.ate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  // A policy só libera a trilha para admin: sem isso, "permission denied"
  // apareceria como "nenhum acesso registrado", que é afirmação falsa.
  it('não afirma "nenhum acesso" quando a consulta falha', async () => {
    listarAcessosPii.mockRejectedValue(new Error('permission denied for table pii_access_logs'));
    renderTab();

    await waitFor(() => expect(screen.getByTestId('erro-trilha-pii')).toBeInTheDocument());
    expect(screen.queryByText(/Nenhum acesso a dado pessoal registrado/)).not.toBeInTheDocument();
  });

  it('avisa quando o alerta de exfiltração não respondeu', async () => {
    listarSuspeitosPii.mockRejectedValue(new Error('timeout'));
    renderTab();
    await waitFor(() => expect(screen.getByTestId('erro-suspeitos-pii')).toBeInTheDocument());
  });

  it('destaca a janela suspeita das últimas 24 h', async () => {
    listarSuspeitosPii.mockResolvedValue([
      {
        user_id: 'user-1',
        empresa_id: 'empresa-1',
        tabela: 'colaboradores',
        acao: 'export',
        janela: '2026-12-01T13:00:00.000Z',
        total_registros: 900,
        total_eventos: 12,
        ultimo_evento: '2026-12-01T13:40:00.000Z',
      },
    ]);
    renderTab();
    await waitFor(() => expect(screen.getByTestId('alertas-pii')).toBeInTheDocument());
    expect(screen.getByTestId('alertas-pii')).toHaveTextContent('900 registro(s) de colaboradores');
  });

  it('sem a RPC de admin mostra o id curto em vez de esconder o evento', async () => {
    listarAcessosPii.mockResolvedValue([EVENTO]);
    listarOperadores.mockRejectedValue(new Error('permission denied for function admin_list_profiles'));
    renderTab();

    await waitFor(() => expect(screen.getByText('user-1…')).toBeInTheDocument());
    expect(screen.queryByTestId('erro-trilha-pii')).not.toBeInTheDocument();
  });

  it('informa lista vazia quando não houve acesso no filtro', async () => {
    renderTab();
    await waitFor(() =>
      expect(screen.getByText('Nenhum acesso a dado pessoal registrado neste filtro.')).toBeInTheDocument()
    );
  });

  it('CSV sem linha nenhuma avisa em vez de baixar arquivo vazio', async () => {
    const { toast } = await import('sonner');
    const user = userEvent.setup();
    renderTab();

    await waitFor(() => expect(screen.getByTestId('exportar-trilha')).toBeInTheDocument());
    await user.click(screen.getByTestId('exportar-trilha'));
    expect(toast.error).toHaveBeenCalledWith('Nada para exportar neste filtro.');
  });
});
