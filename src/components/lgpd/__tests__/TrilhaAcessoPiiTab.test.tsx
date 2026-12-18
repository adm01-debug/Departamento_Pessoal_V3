import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TrilhaAcessoPiiTab } from '../TrilhaAcessoPiiTab';

const { listarAcessosPii, listarSuspeitosPii, listarAlertasPii, listarOperadores, EVENTO, ALERTA } = vi.hoisted(() => ({
  listarAcessosPii: vi.fn(),
  listarSuspeitosPii: vi.fn(),
  listarAlertasPii: vi.fn(),
  listarOperadores: vi.fn(),
  ALERTA: {
    id: 'al-1',
    user_id: 'user-1',
    empresa_id: 'empresa-1',
    tabela: 'colaboradores',
    acao: 'export',
    janela: '2026-11-19T14:00:00.000Z',
    total_registros: 512,
    created_at: '2026-11-20T06:15:00.000Z',
  },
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
  return { ...real, listarAcessosPii, listarSuspeitosPii, listarAlertasPii, listarOperadores };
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
    listarAlertasPii.mockResolvedValue([]);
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

/**
 * Histórico de alertas de anomalia (`pii_access_alerts`).
 *
 * Estado medido no canônico em 17/12/2026: 7 alertas gravados pelo cron
 * `pii-access-anomaly-daily` e `v_pii_access_suspeitos` devolvendo 0 linhas —
 * ou seja, a aba mostrava "nada suspeito" com a evidência gravada e ilegível.
 */
describe('TrilhaAcessoPiiTab — histórico de alertas de PII', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarAcessosPii.mockResolvedValue([]);
    listarSuspeitosPii.mockResolvedValue([]);
    listarAlertasPii.mockResolvedValue([]);
    listarOperadores.mockResolvedValue([{ userId: 'user-1', nome: 'Ana Souza' }]);
  });

  it('mostra o alerta já registrado mesmo com a janela viva vazia', async () => {
    listarAlertasPii.mockResolvedValue([ALERTA]);
    renderTab();

    const bloco = await screen.findByTestId('historico-alertas-pii');
    expect(bloco).toHaveTextContent('Ana Souza');
    expect(bloco).toHaveTextContent('512');
    expect(bloco).toHaveTextContent('colaboradores');
    expect(bloco).toHaveTextContent('Exportação');
  });

  it('lê o histórico da empresa selecionada', async () => {
    renderTab();
    await waitFor(() => expect(listarAlertasPii).toHaveBeenCalled());
    expect(listarAlertasPii.mock.calls[0][0]).toBe('empresa-1');
  });

  it('não duplica a janela que a view ainda mostra como viva', async () => {
    listarSuspeitosPii.mockResolvedValue([
      {
        user_id: 'user-1',
        empresa_id: 'empresa-1',
        tabela: 'colaboradores',
        acao: 'export',
        janela: '2026-11-19T14:00:00.000Z',
        total_registros: 512,
      },
    ]);
    listarAlertasPii.mockResolvedValue([ALERTA]);
    renderTab();

    await waitFor(() => expect(screen.getByTestId('alertas-pii')).toBeInTheDocument());
    expect(screen.queryByTestId('historico-alertas-pii')).not.toBeInTheDocument();
  });

  it('mostra o histórico quando a janela viva é de outro evento', async () => {
    listarSuspeitosPii.mockResolvedValue([
      {
        user_id: 'user-1',
        empresa_id: 'empresa-1',
        tabela: 'documentos',
        acao: 'download',
        janela: '2026-12-17T09:00:00.000Z',
        total_registros: 80,
      },
    ]);
    listarAlertasPii.mockResolvedValue([ALERTA]);
    renderTab();

    expect(await screen.findByTestId('alertas-pii')).toBeInTheDocument();
    expect(await screen.findByTestId('historico-alertas-pii')).toBeInTheDocument();
  });

  it('avisa quando o histórico não responde, sem esconder a trilha', async () => {
    listarAlertasPii.mockRejectedValue(new Error('TENANT_FORBIDDEN'));
    renderTab();

    expect(await screen.findByTestId('erro-alertas-pii')).toBeInTheDocument();
    expect(screen.getByTestId('exportar-trilha')).toBeInTheDocument();
  });

  it('não mostra bloco de histórico quando não há alerta', async () => {
    renderTab();
    await waitFor(() => expect(listarAlertasPii).toHaveBeenCalled());
    expect(screen.queryByTestId('historico-alertas-pii')).not.toBeInTheDocument();
  });
});
