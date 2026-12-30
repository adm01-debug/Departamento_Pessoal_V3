import { describe, it, expect, vi, beforeEach } from 'vitest';
import { pontoMonitorService } from '../pontoMonitorService';

const { mockWarn, mockToastError } = vi.hoisted(() => ({
  mockWarn: vi.fn(),
  mockToastError: vi.fn(),
}));

vi.mock('../loggerService', () => ({
  loggerService: { warn: mockWarn },
}));

vi.mock('sonner', () => ({
  toast: { error: mockToastError },
}));

// ─── logEvent ─────────────────────────────────────────────────────────────────

describe('pontoMonitorService.logEvent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWarn.mockResolvedValue(undefined);
  });

  it('persiste o evento como warn pelo loggerService (RPC SECURITY DEFINER)', async () => {
    await pontoMonitorService.logEvent('TEST_EVENT', { key: 'val' });
    expect(mockWarn).toHaveBeenCalledWith('TEST_EVENT', {
      origem: 'ponto_monitor',
      detalhes: { key: 'val' },
    });
  });

  it('não depende mais do client do Supabase: nenhum mock de client é preciso', async () => {
    // A tabela ponto_auditoria tem RLS ligada e policy só de SELECT — todo
    // insert vindo do navegador voltava 42501. Este arquivo não declara
    // vi.mock de '@/integrations/supabase/client': se o serviço ainda tocasse
    // a tabela, a chamada abaixo quebraria por falta do client.
    await expect(pontoMonitorService.logEvent('SEM_CLIENT', { a: 1 })).resolves.toBeUndefined();
    expect(mockWarn).toHaveBeenCalledTimes(1);
  });

  it('engole falha do logger sem lançar (monitoramento não derruba o fluxo)', async () => {
    mockWarn.mockRejectedValue(new Error('logger fora do ar'));
    await expect(pontoMonitorService.logEvent('EV', {})).resolves.toBeUndefined();
  });
});

// ─── trackGeofenceFailure ─────────────────────────────────────────────────────

describe('pontoMonitorService.trackGeofenceFailure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWarn.mockResolvedValue(undefined);
  });

  it('registra GEOFENCE_FAILURE com colaborador, coordenadas e raio', async () => {
    await pontoMonitorService.trackGeofenceFailure('col-1', -23.5, -46.6, 100);
    expect(mockWarn).toHaveBeenCalledWith(
      'GEOFENCE_FAILURE',
      expect.objectContaining({
        origem: 'ponto_monitor',
        detalhes: expect.objectContaining({
          colaboradorId: 'col-1',
          coords: { lat: -23.5, lng: -46.6 },
          radius: 100,
        }),
      })
    );
  });
});

// ─── trackOfflineSync ─────────────────────────────────────────────────────────

describe('pontoMonitorService.trackOfflineSync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockWarn.mockResolvedValue(undefined);
  });

  it('registra OFFLINE_SYNC_COMPLETE com os contadores', async () => {
    await pontoMonitorService.trackOfflineSync(5, 0);
    expect(mockWarn).toHaveBeenCalledWith(
      'OFFLINE_SYNC_COMPLETE',
      expect.objectContaining({
        detalhes: expect.objectContaining({ syncedCount: 5, errorCount: 0 }),
      })
    );
  });

  it('avisa o usuário quando houve erro na sincronização', async () => {
    await pontoMonitorService.trackOfflineSync(3, 2);
    expect(mockToastError).toHaveBeenCalledWith(expect.stringContaining('2'));
  });

  it('não avisa quando não houve erro', async () => {
    await pontoMonitorService.trackOfflineSync(5, 0);
    expect(mockToastError).not.toHaveBeenCalled();
  });
});
