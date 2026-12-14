import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { mockGerarEventosSST } = vi.hoisted(() => ({ mockGerarEventosSST: vi.fn() }));

vi.mock('@/hooks/useESocial', () => ({
  useESocial: () => ({
    eventos: [],
    stats: { enviados: 0, pendentes: 0, erros: 0, conformidade: null },
    isLoading: false,
    criarEvento: vi.fn(),
    enviarEvento: vi.fn(),
    enviarLote: vi.fn(),
    reenviarEvento: vi.fn(),
    gerarEventosPeriodo: vi.fn(),
    gerarEventosSST: mockGerarEventosSST,
    gerandoEventosSST: false,
    salvarConfig: vi.fn(),
    config: {},
    certificados: [],
    logs: [],
    adicionarCertificado: vi.fn(),
    enviandoCertificado: false,
    excluirCertificado: vi.fn(),
    excluindoCertificado: false,
    refreshLogs: vi.fn(),
    isSending: false,
    eventoEmEnvio: null,
    enviandoLote: false,
  }),
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'emp-1', nome_fantasia: 'Promo', cnpj: '11222333000181' } }),
}));

vi.mock('@/utils/dateLocal', async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  currentCompetenciaLocal: () => '2026-12',
}));

vi.mock('@/services/piiAccessLogService', () => ({ registrarAcessoPII: vi.fn() }));

// Filhos pesados da página não participam deste contrato.
vi.mock('@/components/esocial/ESocialComplianceScore', () => ({ ESocialComplianceScore: () => null }));
vi.mock('@/components/esocial/ESocialPendenciasCard', () => ({ ESocialPendenciasCard: () => null }));
vi.mock('@/components/esocial/ESocialConciliacao', () => ({ ESocialConciliacao: () => null }));
vi.mock('@/components/esocial/ESocialTimeline', () => ({ ESocialTimeline: () => null }));
vi.mock('@/components/esocial/ESocialAuditDialog', () => ({ ESocialAuditDialog: () => null }));
vi.mock('@/components/esocial/tabs', () => ({
  ESocialLogsTab: () => null,
  ESocialConfigTab: () => null,
  ESocialEventDetailsDialog: () => null,
}));

import ESocialPage from '../ESocialPage';

describe('ESocialPage — botão de eventos de SST', () => {
  beforeEach(() => vi.clearAllMocks());

  it('mostra o botão na Central eSocial e dispara a geração com a competência selecionada', () => {
    render(
      <MemoryRouter>
        <ESocialPage />
      </MemoryRouter>
    );

    const botao = screen.getByRole('button', { name: /Gerar Eventos de SST \(2026-12\)/i });
    expect(botao).toBeTruthy();

    fireEvent.click(botao);

    expect(mockGerarEventosSST).toHaveBeenCalledWith({ empresaId: 'emp-1', competencia: '2026-12' });
  });
});
