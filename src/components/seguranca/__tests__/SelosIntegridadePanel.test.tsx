import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockRpc } = vi.hoisted(() => ({ mockRpc: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mockRpc } }));

import { SelosIntegridadePanel } from '../SelosIntegridadePanel';
import { resumirSelos, ordenarSelos, type SeloIntegridadeRow } from '../selosIntegridade';

function renderPanel() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <SelosIntegridadePanel />
    </QueryClientProvider>
  );
}

const SEM_DIVERGENCIA: SeloIntegridadeRow[] = [
  { tabela: 'ferias', selados: 8, divergentes: 0 },
  { tabela: 'batidas_ponto', selados: 1, divergentes: 0 },
];

describe('resumirSelos', () => {
  it('soma selados e divergentes de todas as tabelas', () => {
    expect(
      resumirSelos([
        { tabela: 'a', selados: 3, divergentes: 1 },
        { tabela: 'b', selados: 5, divergentes: 0 },
        { tabela: 'c', selados: 2, divergentes: 2 },
      ])
    ).toEqual({ tabelas: 3, selados: 10, divergentes: 3, tabelasComDivergencia: 2 });
  });

  it('devolve zeros para lista vazia', () => {
    expect(resumirSelos([])).toEqual({
      tabelas: 0,
      selados: 0,
      divergentes: 0,
      tabelasComDivergencia: 0,
    });
  });
});

describe('ordenarSelos', () => {
  it('põe as tabelas com divergência primeiro', () => {
    const saida = ordenarSelos([
      { tabela: 'ok_muitos', selados: 90, divergentes: 0 },
      { tabela: 'ruim', selados: 2, divergentes: 1 },
    ]);
    expect(saida[0].tabela).toBe('ruim');
  });

  it('desempata por nome quando selos e divergências empatam', () => {
    const saida = ordenarSelos([
      { tabela: 'zeta', selados: 1, divergentes: 0 },
      { tabela: 'alfa', selados: 1, divergentes: 0 },
    ]);
    expect(saida.map((l) => l.tabela)).toEqual(['alfa', 'zeta']);
  });

  it('não muta a entrada', () => {
    const entrada = [
      { tabela: 'zeta', selados: 1, divergentes: 0 },
      { tabela: 'alfa', selados: 1, divergentes: 0 },
    ];
    ordenarSelos(entrada);
    expect(entrada[0].tabela).toBe('zeta');
  });
});

describe('SelosIntegridadePanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('usa a RPC de verificação de selos restrita a admin', async () => {
    mockRpc.mockResolvedValue({ data: SEM_DIVERGENCIA, error: null });
    renderPanel();
    await screen.findByText('Selos de Integridade');
    expect(mockRpc).toHaveBeenCalledWith('sec_verify_seals_admin');
  });

  it('mostra o total de registros selados e zero divergências', async () => {
    mockRpc.mockResolvedValue({ data: SEM_DIVERGENCIA, error: null });
    renderPanel();
    await screen.findByText('Selos de Integridade');
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getAllByText('Íntegra')).toHaveLength(2);
  });

  it('destaca a tabela com selo divergente', async () => {
    mockRpc.mockResolvedValue({
      data: [
        { tabela: 'ferias', selados: 8, divergentes: 0 },
        { tabela: 'holerites', selados: 4, divergentes: 2 },
      ],
      error: null,
    });
    renderPanel();
    expect(await screen.findByText('2 divergente(s)')).toBeInTheDocument();
  });

  it('distingue falta de permissão de lista vazia', async () => {
    mockRpc.mockResolvedValue({ data: null, error: new Error('insufficient_privilege') });
    renderPanel();
    expect(await screen.findByText(/disponível apenas para administradores/i)).toBeInTheDocument();
  });

  it('explica quando nenhuma tabela selada tem registro', async () => {
    mockRpc.mockResolvedValue({ data: [], error: null });
    renderPanel();
    expect(await screen.findByText(/Nenhuma tabela selada tem registro para verificar/i)).toBeInTheDocument();
  });
});
