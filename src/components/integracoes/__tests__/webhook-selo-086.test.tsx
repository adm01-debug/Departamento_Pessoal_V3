import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createWrapper } from '@/test/queryWrapper';

// Etapa 086 do QA: a tela não pode exibir selo verde fixo para webhook que nunca
// entregou nada, nem anunciar "Em tempo real" onde não há disparo instantâneo.

const svc = vi.hoisted(() => ({
  getConfig: vi.fn(),
  saveConfig: vi.fn(),
  getRemessas: vi.fn(),
  getArquivoRemessa: vi.fn(),
  listar: vi.fn(),
  getLogs: vi.fn(),
  criar: vi.fn(),
  excluir: vi.fn(),
}));

vi.mock('@/services/integracaoService', () => ({
  cnabService: {
    getConfig: svc.getConfig,
    saveConfig: svc.saveConfig,
    getRemessas: svc.getRemessas,
    getArquivoRemessa: svc.getArquivoRemessa,
  },
  webhookService: { listar: svc.listar, getLogs: svc.getLogs, criar: svc.criar, excluir: svc.excluir },
}));

vi.mock('@/services/whatsappService', () => ({
  whatsappService: { getConfig: vi.fn(), saveConfig: vi.fn() },
}));

vi.mock('@/hooks/useEmpresas', () => ({
  useEmpresas: () => ({ empresaAtual: { id: 'empresa-1' } }),
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/contexts', () => ({
  useAuth: () => ({ isAdmin: false, hasRole: (role: string) => role === 'rh' }),
}));

import { WebhookConfigPanel } from '../ConfigPanels';

function webhookValido(extra: Record<string, unknown> = {}) {
  return {
    id: 'wh-1',
    empresa_id: 'empresa-1',
    url: 'https://hooks.test/rh',
    eventos: ['colaborador.criado'],
    ativo: true,
    secret: null,
    ultimo_envio: null,
    ultimo_status: null,
    created_at: null,
    ...extra,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  svc.getRemessas.mockResolvedValue([]);
  svc.getLogs.mockResolvedValue([]);
  svc.getConfig.mockResolvedValue(null);
});

describe('selo do webhook (etapa 086)', () => {
  it('webhook ativo que nunca entregou diz "Sem entrega", não "Ativo"', async () => {
    svc.listar.mockResolvedValue([webhookValido()]);
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    const selo = await screen.findByTestId('webhook-selo');
    expect(selo.textContent).toBe('Sem entrega');
    expect(screen.queryByText('Ativo')).toBeNull();
  });

  it('webhook com entrega 200 é rotulado "Ativa"', async () => {
    svc.listar.mockResolvedValue([webhookValido({ ultimo_envio: '2026-12-01T10:00:00Z', ultimo_status: 200 })]);
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    const selo = await screen.findByTestId('webhook-selo');
    expect(selo.textContent).toBe('Ativa');
  });

  it('webhook com última entrega em erro expõe o código', async () => {
    svc.listar.mockResolvedValue([webhookValido({ ultimo_envio: '2026-12-01T10:00:00Z', ultimo_status: 500 })]);
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    const selo = await screen.findByTestId('webhook-selo');
    expect(selo.textContent).toBe('Falha 500');
  });

  it('webhook inativo aparece como "Inativa"', async () => {
    svc.listar.mockResolvedValue([webhookValido({ ativo: false })]);
    const { wrapper } = createWrapper();
    render(<WebhookConfigPanel />, { wrapper });

    const selo = await screen.findByTestId('webhook-selo');
    expect(selo.textContent).toBe('Inativa');
  });
});
