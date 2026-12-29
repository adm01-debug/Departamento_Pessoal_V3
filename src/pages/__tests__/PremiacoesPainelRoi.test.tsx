import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PremiacoesPage from '@/pages/PremiacoesPage';
import { premiacoesService } from '@/services/premiacoesService';

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), promise: vi.fn() } }));
vi.mock('@/hooks', () => ({ useEmpresas: () => ({ empresaAtual: { id: 'emp-1' } }) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ hasRole: () => true }) }));
vi.mock('@/utils/dateLocal', () => ({ todayLocalISO: () => '2026-11-12' }));
vi.mock('@/components/layout', () => ({
  PageLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/PageTitle', () => ({ PageTitle: () => null }));
vi.mock('@/components/premiacoes/RewardsSimulator', () => ({ RewardsSimulator: () => null }));
vi.mock('@/components/premiacoes/CampaignWizard', () => ({ CampaignWizard: () => null }));
vi.mock('@/components/premiacoes/PagamentosTab', () => ({ PagamentosTab: () => null }));
vi.mock('@/components/premiacoes/AuditoriaTab', () => ({ AuditoriaTab: () => null }));

// O painel é observado por props: o teste prova que a PÁGINA entrega dados
// reais (nunca opções fixas de unidade/meta) e que os filtros recortam a lista.
vi.mock('@/components/premiacoes/PainelAuditoriaRoi', () => ({
  PainelAuditoriaRoi: (props: {
    pagamentos: { id: string; status: string }[];
    campanhas: { valor: string }[];
    statusOpcoes: string[];
    periodos: { valor: string }[];
    onPeriodoFiltroChange: (v: string) => void;
    onVerHistorico: (p: { id: string }) => void;
  }) => (
    <div
      data-testid="painel-roi"
      data-linhas={props.pagamentos.length}
      data-ids={props.pagamentos.map((p) => p.id).join(',')}
      data-campanhas={props.campanhas.map((c) => c.valor).join(',')}
      data-status={props.statusOpcoes.join(',')}
      data-periodos={props.periodos.map((p) => p.valor).join(',')}
    >
      <button onClick={() => props.onPeriodoFiltroChange('2026-10')}>filtrar-outubro</button>
      <button onClick={() => props.onVerHistorico(props.pagamentos[0])}>abrir-historico</button>
    </div>
  ),
}));

vi.mock('@/components/premiacoes/PagamentosDialogs', () => ({
  PagamentosDialogs: (props: { detalhes: { id: string } | null }) => (
    <div data-testid="dialogo-detalhes" data-detalhe={props.detalhes?.id ?? ''} />
  ),
}));

vi.mock('@/services/premiacoesService', () => ({
  PERIODO_SEM_DATA: '__sem_data__',
  premiacoesService: {
    listarCampanhas: vi.fn(),
    listarPagamentos: vi.fn(),
    listarAuditoria: vi.fn(),
    lancarRascunhoCampanha: vi.fn(),
    excluirRascunhoCampanha: vi.fn(),
  },
}));

const pagamento = (id: string, campanhaId: string, status: string, data: string | null) => ({
  id,
  campanha_id: campanhaId,
  colaborador_id: 'c1',
  status,
  data_pagamento: data,
  valor_aprovado: 100,
  valor_calculado: 100,
  valor_folha_real: 0,
  status_conciliacao: null,
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <PremiacoesPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('PremiacoesPage – Painel Gerencial de Auditoria & ROI', () => {
  beforeEach(() => {
    vi.mocked(premiacoesService.listarAuditoria).mockResolvedValue([] as never);
    vi.mocked(premiacoesService.listarCampanhas).mockResolvedValue([
      { id: 'cp1', nome: 'Campanha Alfa', data_inicio: '2026-10-01', data_fim: '2026-10-31', status: 'ativa' },
    ] as never);
    vi.mocked(premiacoesService.listarPagamentos).mockResolvedValue([
      pagamento('p1', 'cp1', 'pago', '2026-10-05'),
      pagamento('p2', 'cp1', 'calculado', '2026-11-06'),
      pagamento('p3', 'cp9', 'rejeitado', null),
    ] as never);
  });

  it('a aba Auditoria mostra o painel com os pagamentos e as opções REAIS', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: /auditoria/i }));
    const painel = await screen.findByTestId('painel-roi');

    expect(painel.getAttribute('data-linhas')).toBe('3');
    // Só campanhas que têm pagamento entram no seletor (nada inventado).
    expect(painel.getAttribute('data-campanhas')).toBe('cp1');
    // Os status vêm dos dados; as opções fixas antigas de unidade/meta sumiram.
    expect(painel.getAttribute('data-status')).toBe('calculado,pago,rejeitado');
    expect(painel.getAttribute('data-status')).not.toContain('Matriz');
    expect(painel.getAttribute('data-periodos')).toContain('2026-10');
    expect(painel.getAttribute('data-periodos')).toContain('__sem_data__');
  });

  it('filtrar por período recorta a lista do painel', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: /auditoria/i }));
    fireEvent.click(await screen.findByText('filtrar-outubro'));

    expect((await screen.findByTestId('painel-roi')).getAttribute('data-ids')).toBe('p1');
  });

  it('o atalho de histórico abre o diálogo de detalhes do pagamento', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('tab', { name: /auditoria/i }));
    expect((await screen.findByTestId('dialogo-detalhes')).getAttribute('data-detalhe')).toBe('');

    fireEvent.click(await screen.findByText('abrir-historico'));
    expect((await screen.findByTestId('dialogo-detalhes')).getAttribute('data-detalhe')).toBe('p1');
  });
});
