import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SSTDocumentosTecnicosTab } from '../SSTDocumentosTecnicosTab';

const { listarOrdensServico, listarLaudosLtcat, listarCargosDaEmpresa, urlDocumentoSst, OS } = vi.hoisted(() => ({
  listarOrdensServico: vi.fn(),
  listarLaudosLtcat: vi.fn(),
  listarCargosDaEmpresa: vi.fn(),
  urlDocumentoSst: vi.fn(),
  OS: {
    id: 'os-1',
    empresa_id: 'empresa-1',
    escopo: 'cargo',
    cargo_id: 'cargo-7',
    colaborador_id: null,
    titulo: 'OS Trabalho em Altura',
    descricao_atividades: null,
    riscos: [{ tipo: 'Físico', descricao: 'Queda' }],
    medidas_controle: ['Cinto'],
    epis_obrigatorios: ['Cinto paraquedista', 'Talabarte'],
    procedimentos_emergencia: null,
    penalidades_descumprimento: null,
    responsavel_nome: 'Eng. Ana',
    responsavel_cargo: null,
    responsavel_registro: 'CREA-1',
    arquivo_path: 'empresa-1/os/123.pdf',
    hash_sha256: 'deadbeefcafe0011',
    versao: 2,
    status: 'ativa',
    gerado_por: null,
    metadata: {},
    created_at: '2026-12-01T12:00:00.000Z',
    updated_at: '2026-12-01T12:00:00.000Z',
  },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('@/services/sst/documentosTecnicosService', async () => {
  const real = await import('@/services/sst/documentosTecnicosService');
  return { ...real, listarOrdensServico, listarLaudosLtcat, listarCargosDaEmpresa, urlDocumentoSst };
});

function renderTab() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SSTDocumentosTecnicosTab />
    </QueryClientProvider>
  );
}

describe('SSTDocumentosTecnicosTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarOrdensServico.mockResolvedValue([]);
    listarLaudosLtcat.mockResolvedValue([]);
    listarCargosDaEmpresa.mockResolvedValue([{ id: 'cargo-7', nome: 'Operador de Empilhadeira' }]);
    urlDocumentoSst.mockResolvedValue('https://exemplo/os.pdf');
    vi.stubGlobal('open', vi.fn());
  });

  it('mostra a OS emitida com cargo resolvido, versão, contagens e hash', async () => {
    listarOrdensServico.mockResolvedValue([OS]);
    renderTab();

    await waitFor(() => expect(screen.getByText(/OS Trabalho em Altura/)).toBeInTheDocument());
    expect(screen.getByText('v2')).toBeInTheDocument();
    expect(screen.getByText('Operador de Empilhadeira')).toBeInTheDocument();
    expect(screen.getByText('deadbeefcafe…')).toBeInTheDocument();
    expect(screen.getByText('ativa')).toBeInTheDocument();
  });

  it('baixa o PDF por URL assinada nova (a da geração vale só 5 min)', async () => {
    listarOrdensServico.mockResolvedValue([OS]);
    const user = userEvent.setup();
    renderTab();

    await waitFor(() => expect(screen.getByRole('button', { name: /PDF/ })).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: /PDF/ }));

    await waitFor(() => expect(urlDocumentoSst).toHaveBeenCalledWith('empresa-1/os/123.pdf'));
    expect(window.open).toHaveBeenCalledWith('https://exemplo/os.pdf', '_blank', 'noopener');
  });

  it('registro sem PDF no bucket não oferece download', async () => {
    listarOrdensServico.mockResolvedValue([{ ...OS, arquivo_path: null }]);
    renderTab();

    await waitFor(() => expect(screen.getByText('sem arquivo')).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /PDF/ })).not.toBeInTheDocument();
  });

  it('não afirma "nenhuma OS emitida" quando a consulta falha', async () => {
    listarOrdensServico.mockRejectedValue(new Error('permission denied'));
    renderTab();

    await waitFor(() => expect(screen.getByTestId('erro-os')).toBeInTheDocument());
    expect(screen.queryByText(/Nenhuma Ordem de Serviço emitida/)).not.toBeInTheDocument();
  });

  it('informa lista vazia quando a empresa não emitiu OS', async () => {
    renderTab();
    await waitFor(() =>
      expect(screen.getByText('Nenhuma Ordem de Serviço emitida para esta empresa.')).toBeInTheDocument()
    );
  });
});
