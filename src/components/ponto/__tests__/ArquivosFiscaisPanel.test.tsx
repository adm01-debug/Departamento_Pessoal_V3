import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ArquivosFiscaisPanel } from '../ArquivosFiscaisPanel';

const { listarGeracoesAfd, listarGeracoesAej, listarImportacoesAfdt } = vi.hoisted(() => ({
  listarGeracoesAfd: vi.fn(),
  listarGeracoesAej: vi.fn(),
  listarImportacoesAfdt: vi.fn(),
}));

vi.mock('@/services/relogio/arquivosFiscaisService', async () => {
  const real = await import('@/services/relogio/arquivosFiscaisService');
  return {
    ...real,
    listarGeracoesAfd,
    listarGeracoesAej,
    listarImportacoesAfdt,
  };
});

vi.mock('@/contexts', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ArquivosFiscaisPanel empresaId="empresa-1" />
    </QueryClientProvider>
  );
}

const AFD = {
  id: 'afd-1',
  empresa_id: 'empresa-1',
  periodo_inicio: '2026-11-01',
  periodo_fim: '2026-11-30',
  total_colaboradores: 12,
  total_marcacoes: 480,
  colaboradores_sem_pis: 1,
  tamanho_bytes: 2048,
  hash_sha256: 'abcdef0123456789abcdef',
  status: 'gerado',
  erro: null,
  gerado_por: 'user-1',
  created_at: '2026-12-01T10:00:00.000Z',
};

describe('ArquivosFiscaisPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarGeracoesAfd.mockResolvedValue([]);
    listarGeracoesAej.mockResolvedValue([]);
    listarImportacoesAfdt.mockResolvedValue([]);
  });

  it('lê as três tabelas da empresa selecionada', async () => {
    renderPanel();
    await waitFor(() => expect(listarGeracoesAfd).toHaveBeenCalledWith('empresa-1'));
    expect(listarGeracoesAej).toHaveBeenCalledWith('empresa-1');
    expect(listarImportacoesAfdt).toHaveBeenCalledWith('empresa-1');
  });

  it('mostra período, hash e responsável do AFD emitido', async () => {
    listarGeracoesAfd.mockResolvedValue([AFD]);
    renderPanel();

    await waitFor(() => expect(screen.getByText('01/11/2026 a 30/11/2026')).toBeInTheDocument());
    expect(screen.getByText('abcdef012345…')).toBeInTheDocument();
    expect(screen.getByText('2.0 KB')).toBeInTheDocument();
    expect(screen.getByText('Você')).toBeInTheDocument();
    expect(screen.getByText('gerado')).toBeInTheDocument();
  });

  it('não afirma "nenhum AFD emitido" quando a consulta falha', async () => {
    listarGeracoesAfd.mockRejectedValue(new Error('permission denied'));
    renderPanel();

    await waitFor(() => expect(screen.getByTestId('erro-afd')).toBeInTheDocument());
    expect(screen.queryByText(/Nenhum AFD emitido/)).not.toBeInTheDocument();
  });

  it('informa lista vazia quando a empresa não emitiu AFD', async () => {
    renderPanel();
    await waitFor(() => expect(screen.getByText('Nenhum AFD emitido para esta empresa.')).toBeInTheDocument());
  });
});
