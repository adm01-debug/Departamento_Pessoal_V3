import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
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

async function mockInvoke() {
  const { supabase } = await import('@/integrations/supabase/client');
  return supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;
}

describe('pontoOfflineService.syncOfflineQueue — fila enfileirada durante a sincronização', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('preserva batida enfileirada enquanto o lote estava em envio', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    const invoke = await mockInvoke();
    invoke.mockImplementationOnce(async () => {
      // Outra aba (ou o mesmo usuário) enfileira durante o await da Edge Function.
      await pontoOfflineService.queueRegistro({ ...baseReg, timestamp: '2026-01-01T09:00:00Z' });
      return { data: { success: true, success_count: 1, error_count: 0 }, error: null };
    });

    const r = await pontoOfflineService.syncOfflineQueue();

    expect(r).toEqual({ synced: 1, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    expect(await pontoOfflineService.getQueueSize()).toBe(1);
  });

  it('preserva batida enfileirada durante o await e mantém na fila a que falhou no lote', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    const invoke = await mockInvoke();
    invoke.mockImplementationOnce(async (_fn: string, opts: { body: { registros: { id: string }[] } }) => {
      const falhou = opts.body.registros[0];
      await pontoOfflineService.queueRegistro({ ...baseReg, timestamp: '2026-01-01T09:00:00Z' });
      return {
        data: { success: true, success_count: 0, error_count: 1, details: [{ id: falhou.id }] },
        error: null,
      };
    });

    const r = await pontoOfflineService.syncOfflineQueue();

    expect(r).toEqual({ synced: 0, errors: 1, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    // A que falhou continua na fila e a nova (enfileirada no meio do envio) não foi perdida.
    expect(await pontoOfflineService.getQueueSize()).toBe(2);
    expect(a.id).toBeTruthy();
  });

  it('esvazia a fila quando nada novo chegou', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    const invoke = await mockInvoke();
    invoke.mockResolvedValueOnce({ data: { success: true, success_count: 1, error_count: 0 }, error: null });

    await pontoOfflineService.syncOfflineQueue();

    expect(localStorage.getItem('ponto_offline_queue')).toBeNull();
  });
});
