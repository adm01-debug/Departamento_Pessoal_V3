import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

vi.mock('idb', () => ({
  openDB: vi.fn().mockResolvedValue({
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    delete: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
    keys: vi.fn().mockResolvedValue([]),
    transaction: vi.fn().mockReturnValue({ objectStore: vi.fn().mockReturnValue({}) }),
    objectStoreNames: { contains: vi.fn().mockReturnValue(true) },
  }),
}));

vi.mock('@/services/pontoMonitorService', () => ({
  pontoMonitorService: {
    logEvent: vi.fn().mockResolvedValue(undefined),
    trackOfflineSync: vi.fn().mockResolvedValue(undefined),
  },
}));

import { pontoOfflineService } from '../pontoOfflineService';

const baseReg = {
  tipo: 'entrada' as const,
  colaborador_id: 'c1',
  empresa_id: 'e1',
  timestamp: '2026-01-01T08:00:00Z',
  dispositivoId: 'dev-1',
};

// Item ponto-jorn-0285: o lock em localStorage não impede duas abas de
// sincronizarem ao mesmo tempo; navigator.locks é a serialização real.
describe('pontoOfflineService.syncOfflineQueue — Web Locks entre abas', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('serializa a sincronização com navigator.locks.request', async () => {
    const request = vi.fn(async (_nome: string, cb: () => Promise<unknown>) => cb());
    vi.stubGlobal('navigator', { ...navigator, locks: { request } });

    await pontoOfflineService.queueRegistro(baseReg);
    const { supabase } = await import('@/integrations/supabase/client');
    const invoke = supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;
    invoke.mockResolvedValueOnce({ data: { success: true, success_count: 1, error_count: 0 }, error: null });

    const r = await pontoOfflineService.syncOfflineQueue();

    expect(request).toHaveBeenCalledWith('ponto-offline-sync', expect.any(Function));
    expect(request).toHaveBeenCalledWith('ponto-offline-fila', expect.any(Function));
    expect(r.synced).toBe(1);
  });
});
