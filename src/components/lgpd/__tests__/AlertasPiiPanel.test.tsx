import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AlertasPiiPanel } from '@/components/lgpd/AlertasPiiPanel';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
}));

vi.mock('@/services/edgeFunctionsService', () => ({
  edgeFunctionsService: { listarAlertasPii: mocks.listar },
}));

const EMPRESA = '61e7d382-549f-4b17-afa4-4578ebc919f3';

const LEITURA = {
  id: 'a1',
  user_id: 'ed8ba796-912b-4e72-ab12-6f63555b26e1',
  usuario_nome: 'Ana Souza',
  tabela: 'colaboradores',
  acao: 'select',
  janela: '2026-11-18T05:00:00+00:00',
  total_registros: 256,
  created_at: '2026-11-18T06:15:00Z',
};

const EXPORTACAO = {
  ...LEITURA,
  id: 'a2',
  acao: 'export',
  usuario_nome: null,
  total_registros: 80,
};

const renderPanel = (empresaId: string | null | undefined) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <AlertasPiiPanel empresaId={empresaId} />
    </QueryClientProvider>
  );
};

describe('AlertasPiiPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listar.mockResolvedValue({ alertas: [LEITURA, EXPORTACAO] });
  });

  it('lista os alertas da empresa ativa', async () => {
    renderPanel(EMPRESA);
    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    await waitFor(() => expect(mocks.listar).toHaveBeenCalledWith({ empresaId: EMPRESA }));
  });

  it('traduz a ação gravada e destaca exportação', async () => {
    renderPanel(EMPRESA);
    expect(await screen.findByText('Leitura')).toBeInTheDocument();
    expect(screen.getByText('Exportação')).toBeInTheDocument();
  });

  it('conta as exportações no resumo', async () => {
    renderPanel(EMPRESA);
    expect(await screen.findByTestId('alertas-pii-resumo')).toHaveTextContent(
      '2 alerta(s) registrado(s), 1 de exportação de dados.'
    );
  });

  it('cai no user_id quando o perfil não tem nome', async () => {
    mocks.listar.mockResolvedValue({ alertas: [EXPORTACAO] });
    renderPanel(EMPRESA);
    expect(await screen.findByText(EXPORTACAO.user_id)).toBeInTheDocument();
  });

  it('avisa quando não há alerta', async () => {
    mocks.listar.mockResolvedValue({ alertas: [] });
    renderPanel(EMPRESA);
    expect(await screen.findByText('Nenhum acesso em volume anormal registrado nesta empresa.')).toBeInTheDocument();
  });

  it('mostra estado de erro quando a função falha', async () => {
    mocks.listar.mockRejectedValue(new Error('403'));
    renderPanel(EMPRESA);
    expect(await screen.findByTestId('alertas-pii-erro')).toBeInTheDocument();
  });

  it('sem empresa ativa não chama a função', async () => {
    renderPanel(null);
    expect(await screen.findByText('Sem empresa ativa para buscar os alertas.')).toBeInTheDocument();
    expect(mocks.listar).not.toHaveBeenCalled();
  });
});
