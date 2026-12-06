import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  listar: vi.fn(),
}));

vi.mock('@/services', () => ({
  pesquisaService: { listar: mocks.listar },
}));

vi.mock('@/components/pesquisas/ResponderPesquisaDialog', () => ({
  ResponderPesquisaDialog: ({ pesquisa }: { pesquisa: { titulo: string } | null }) => (
    <div data-testid="responder-dialog">{pesquisa?.titulo}</div>
  ),
}));

import { PortalPesquisasTab } from '../portal/PortalPesquisasTab';

const EMPRESA = '11111111-1111-1111-1111-111111111111';

const ATIVA = {
  id: 'p1',
  titulo: 'Clima 2º semestre',
  descricao: 'Como você está se sentindo no time?',
  tipo: 'clima',
  status: 'ativa',
  anonima: true,
  data_inicio: '2026-12-01',
  data_fim: '2026-12-20',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: null,
  empresa_id: EMPRESA,
  created_by: null,
};

const RASCUNHO = { ...ATIVA, id: 'p2', titulo: 'Rascunho interno', status: 'rascunho' };
const ENCERRADA = { ...ATIVA, id: 'p3', titulo: 'eNPS fechado', status: 'encerrada' };

// Sem valor default: passar `undefined` a um parâmetro com default cai no
// default e o caso "sem empresa ativa" nunca seria exercitado.
const renderTab = (empresaId: string | undefined) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PortalPesquisasTab empresaId={empresaId} />
    </QueryClientProvider>
  );
};

describe('PortalPesquisasTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listar.mockResolvedValue([ATIVA, RASCUNHO, ENCERRADA]);
  });

  it('mostra só pesquisa em andamento — rascunho e encerrada ficam fora', async () => {
    renderTab(EMPRESA);
    expect(await screen.findByText('Clima 2º semestre')).toBeInTheDocument();
    expect(screen.queryByText('Rascunho interno')).not.toBeInTheDocument();
    expect(screen.queryByText('eNPS fechado')).not.toBeInTheDocument();
  });

  it('abre o diálogo de resposta com a pesquisa escolhida', async () => {
    const user = userEvent.setup();
    renderTab(EMPRESA);
    await user.click(await screen.findByRole('button', { name: 'Responder Clima 2º semestre' }));
    expect(await screen.findByTestId('responder-dialog')).toHaveTextContent('Clima 2º semestre');
  });

  it('marca pesquisa anônima e mostra o prazo', async () => {
    renderTab(EMPRESA);
    expect(await screen.findByText('Anônima')).toBeInTheDocument();
    expect(screen.getByText(/Responda até/)).toBeInTheDocument();
  });

  it('avisa quando não há pesquisa aberta', async () => {
    mocks.listar.mockResolvedValue([RASCUNHO]);
    renderTab(EMPRESA);
    expect(await screen.findByText('Nenhuma pesquisa aberta para você responder agora.')).toBeInTheDocument();
  });

  it('mostra estado de erro quando a listagem falha', async () => {
    mocks.listar.mockRejectedValue(new Error('rls'));
    renderTab(EMPRESA);
    expect(await screen.findByTestId('portal-pesquisas-erro')).toBeInTheDocument();
  });

  it('sem empresa ativa não consulta o banco', async () => {
    renderTab(undefined);
    expect(await screen.findByText('Sem empresa ativa para buscar as pesquisas.')).toBeInTheDocument();
    expect(mocks.listar).not.toHaveBeenCalled();
  });

  it('normaliza tipo, status e anonima nulos do banco', async () => {
    mocks.listar.mockResolvedValue([{ ...ATIVA, tipo: null, anonima: null }]);
    renderTab(EMPRESA);
    // tipo nulo cai no default 'clima' e anonima nula vira identificada.
    expect(await screen.findByText('Clima 2º semestre')).toBeInTheDocument();
    expect(screen.queryByText('Anônima')).not.toBeInTheDocument();
  });
});
