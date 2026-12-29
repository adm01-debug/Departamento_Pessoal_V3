import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { makeChain, type Chain } from '@/test/chain';
import MedidasAnalyticsPage from '@/pages/MedidasAnalyticsPage';

const { rpcMock, fromMock, hasRoleMock, exportarExcelMock } = vi.hoisted(() => ({
  rpcMock: vi.fn(),
  fromMock: vi.fn(),
  hasRoleMock: vi.fn(),
  exportarExcelMock: vi.fn(),
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: rpcMock, from: fromMock } }));
vi.mock('@/hooks/useEmpresas', async () => (await import('@/test/empresaMock')).useEmpresasMockModule());
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ hasRole: hasRoleMock }) }));
vi.mock('@/hooks/useExcelExport', () => ({ useExcelExport: () => ({ exportarExcel: exportarExcelMock }) }));

/** Três medidas aplicadas da Ana (caso de atenção), uma do Bruno e um rascunho ignorado. */
const MEDIDAS = [
  {
    id: 'm1',
    tipo: 'advertencia_verbal',
    gravidade: null,
    data_ocorrencia: '2026-03-10',
    status_workflow: 'aplicada',
    colaborador_id: 'col-1',
    colaborador: { nome_completo: 'Ana Souza', departamento: 'Operações', gestor_ferias_id: 'ges-1' },
  },
  {
    id: 'm2',
    tipo: 'advertencia_escrita',
    gravidade: null,
    data_ocorrencia: '2026-04-11',
    status_workflow: 'aplicada',
    colaborador_id: 'col-1',
    colaborador: { nome_completo: 'Ana Souza', departamento: 'Operações', gestor_ferias_id: 'ges-1' },
  },
  {
    id: 'm3',
    tipo: 'suspensao',
    gravidade: 'grave',
    data_ocorrencia: '2026-05-02',
    status_workflow: 'aplicada',
    colaborador_id: 'col-1',
    colaborador: { nome_completo: 'Ana Souza', departamento: 'Operações', gestor_ferias_id: 'ges-1' },
  },
  {
    id: 'm4',
    tipo: 'advertencia_verbal',
    gravidade: null,
    data_ocorrencia: '2026-06-01',
    status_workflow: 'aplicada',
    colaborador_id: 'col-2',
    colaborador: { nome_completo: 'Bruno Lima', departamento: 'Logística', gestor_ferias_id: null },
  },
  {
    id: 'm5',
    tipo: 'justa_causa',
    gravidade: 'grave',
    data_ocorrencia: '2026-06-20',
    status_workflow: 'rascunho',
    colaborador_id: 'col-2',
    colaborador: { nome_completo: 'Bruno Lima', departamento: 'Logística', gestor_ferias_id: null },
  },
];

const REGISTRADO = {
  periodo: { inicio: '2026-01-01', fim: '2026-12-31' },
  resumo: {
    total_medidas: 5,
    colaboradores_envolvidos: 2,
    colaboradores_reincidentes: 1,
    total_suspensoes: 1,
    total_justas_causas: 1,
  },
  por_colaborador: [],
  por_setor: [],
  por_gestor: [],
  heatmap: [],
};

let chainMedidas: Chain;

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <QueryClientProvider client={qc}>
          <MedidasAnalyticsPage />
        </QueryClientProvider>
      </MemoryRouter>
    </HelmetProvider>
  );
}

describe('MedidasAnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hasRoleMock.mockImplementation((papel: string) => papel === 'rh');
    rpcMock.mockResolvedValue({ data: REGISTRADO, error: null });
    chainMedidas = makeChain({ data: MEDIDAS });
    fromMock.mockImplementation((tabela: string) =>
      tabela === 'colaboradores' ? makeChain({ data: [{ id: 'ges-1', nome_completo: 'Carla Dias' }] }) : chainMedidas
    );
  });

  it('mostra os totais das medidas aplicadas e o registrado da função do banco', async () => {
    renderPage();

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    // 4 aplicadas das 5 linhas: o rascunho não conta.
    expect(screen.getByTestId('cards-resumo')).toHaveTextContent('Medidas aplicadas');
    expect(screen.getByText('5 registradas no período (todos os status)')).toBeInTheDocument();
    expect(screen.getByText('Duas ou mais medidas aplicadas na janela')).toBeInTheDocument();
    expect(screen.getByTestId('ranking-setores')).toBeInTheDocument();
    expect(screen.getByTestId('ranking-gestores')).toBeInTheDocument();
    expect(screen.getByTestId('heatmap-mensal')).toBeInTheDocument();
  });

  it('escreve o critério na tela e destaca o colaborador com 3 ou mais medidas', async () => {
    renderPage();

    expect(await screen.findByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByTestId('criterio-reincidencia')).toHaveTextContent('só entram medidas com status Aplicada');
    expect(screen.getByTestId('criterio-reincidencia')).toHaveTextContent('3 ou mais');
    expect(screen.getByTestId('criterio-reincidencia')).toHaveTextContent('últimos 12 meses');

    const destacadas = screen.getAllByTestId('linha-caso-atencao');
    expect(destacadas).toHaveLength(1);
    expect(destacadas[0]).toHaveTextContent('Ana Souza');
    expect(destacadas[0]).toHaveTextContent('Caso de atenção');
    // Bruno tem uma aplicada (a justa causa está em rascunho): não é destacado.
    expect(screen.getByText('Bruno Lima')).toBeInTheDocument();
  });

  it('consulta a RPC e a base de aplicadas com empresa e período', async () => {
    renderPage();

    await waitFor(() => expect(rpcMock).toHaveBeenCalledTimes(1));
    expect(rpcMock.mock.calls[0][0]).toBe('medidas_analytics_reincidencia');
    expect(chainMedidas.eq).toHaveBeenCalledWith('status_workflow', 'aplicada');
  });

  it('recusa período invertido na própria tela', async () => {
    renderPage();
    await screen.findByText('Ana Souza');

    // O campo de data é o DatePicker do Design System (botão + popover): o fim
    // recua 13 meses, ficando antes do início da janela padrão (12 meses).
    fireEvent.click(screen.getByLabelText('Fim'));
    for (let i = 0; i < 13; i += 1) fireEvent.click(screen.getByLabelText('Anterior'));
    fireEvent.click(screen.getByRole('button', { name: /15 de / }));

    expect(await screen.findByText('Período inválido')).toBeInTheDocument();
    expect(screen.queryByTestId('linha-caso-atencao')).not.toBeInTheDocument();
  });

  it('sem papel de RH, gestor ou admin mostra só o agregado, sem nome de colaborador', async () => {
    hasRoleMock.mockReturnValue(false);
    renderPage();

    expect(await screen.findByTestId('sem-permissao-nomes')).toBeInTheDocument();
    expect(screen.queryByTestId('ranking-colaboradores')).not.toBeInTheDocument();
    expect(screen.queryByText('Ana Souza')).not.toBeInTheDocument();
    // O nome nem é pedido ao banco.
    await waitFor(() => expect(chainMedidas.select).toHaveBeenCalled());
    expect(chainMedidas.select.mock.calls[0][0] as string).not.toContain('nome_completo');
  });

  it('exporta o que está na tela', async () => {
    renderPage();
    await screen.findByText('Ana Souza');

    fireEvent.click(screen.getByRole('button', { name: 'Exportar análise' }));

    expect(exportarExcelMock).toHaveBeenCalledTimes(1);
    const [titulo, dados] = exportarExcelMock.mock.calls[0] as [string, Record<string, unknown>[], string[]];
    expect(titulo).toContain('Reincidencia');
    const blocos = dados.map((linha) => linha.Bloco);
    expect(blocos).toContain('Resumo');
    expect(blocos).toContain('Colaborador');
    expect(blocos).toContain('Setor');
    expect(blocos).toContain('Gestor');
    expect(blocos).toContain('Heatmap');
    const ana = dados.find((linha) => linha.Item === 'Ana Souza');
    expect(ana).toMatchObject({ 'Medidas aplicadas': 3, 'Caso de atenção': 'Sim' });
  });

  it('não exporta nome de colaborador sem permissão de papel', async () => {
    hasRoleMock.mockReturnValue(false);
    renderPage();
    await screen.findByTestId('sem-permissao-nomes');
    // Espera a apuração chegar: antes dela não há nada na tela para exportar.
    await waitFor(() => expect(screen.getByTestId('ranking-setores')).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Exportar análise' }));

    const [, dados] = exportarExcelMock.mock.calls[0] as [string, Record<string, unknown>[], string[]];
    expect(dados.map((linha) => linha.Bloco)).not.toContain('Colaborador');
  });

  it('avisa quando a função do banco recusa o papel, mantendo a apuração das aplicadas', async () => {
    rpcMock.mockResolvedValue({ data: null, error: new Error('forbidden') });
    renderPage();

    expect(await screen.findByTestId('aviso-registrado')).toHaveTextContent('forbidden');
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
  });
});
