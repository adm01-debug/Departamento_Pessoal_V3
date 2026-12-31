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

import { pontoOfflineService, FILA_MAX_REGISTROS } from '../pontoOfflineService';

const baseReg = {
  tipo: 'entrada' as const,
  colaborador_id: 'c1',
  empresa_id: 'e1',
  dispositivoId: 'dev-1',
};

// Item ponto-jorn-0278: fila sem teto enchia o localStorage e a batida nova
// sumia com QuotaExceededError.
describe('pontoOfflineService.queueRegistro — teto da fila local', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('mantém a fila no teto e descarta os registros mais antigos', async () => {
    for (let i = 0; i <= FILA_MAX_REGISTROS; i += 1) {
      await pontoOfflineService.queueRegistro({
        ...baseReg,
        timestamp: `2026-01-01T08:00:${String(i % 60).padStart(2, '0')}Z`,
      });
    }
    expect(await pontoOfflineService.getQueueSize()).toBe(FILA_MAX_REGISTROS);
  });

  it('reduz a fila e ancora a batida nova quando o localStorage está sem cota', async () => {
    const setItemOriginal = Storage.prototype.setItem;
    let chamadas = 0;
    const espiao = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
      this: Storage,
      k: string,
      v: string
    ) {
      chamadas += 1;
      if (k === 'ponto_offline_queue' && chamadas === 1) {
        throw new DOMException('quota', 'QuotaExceededError');
      }
      return setItemOriginal.call(this, k, v);
    });

    try {
      await pontoOfflineService.queueRegistro({ ...baseReg, timestamp: '2026-01-01T08:00:00Z' });
    } finally {
      espiao.mockRestore();
    }

    expect(await pontoOfflineService.getQueueSize()).toBeGreaterThan(0);
  });

  it('com a fila cheia de recusadas, a batida nova entra e sai a recusada mais antiga', async () => {
    const recusadas: string[] = [];
    for (let i = 0; i < FILA_MAX_REGISTROS; i += 1) {
      const r = await pontoOfflineService.queueRegistro({
        ...baseReg,
        timestamp: '2026-01-01T08:00:00Z',
        recusa: { motivo: 'Sem permissão', em: '2026-01-01T09:00:00Z' },
      });
      recusadas.push(r.id);
    }

    await pontoOfflineService.queueRegistro({ ...baseReg, timestamp: '2026-01-02T08:00:00Z' });

    const restantes = (await pontoOfflineService.getRecusadas()).map((r) => r.id);
    expect(await pontoOfflineService.getQueueSize()).toBe(FILA_MAX_REGISTROS);
    expect(restantes).toEqual(recusadas.slice(1));
  });
});
