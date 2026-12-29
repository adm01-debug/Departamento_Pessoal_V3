import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn(),
    },
  },
}));

const apagarFoto = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('idb', () => ({
  openDB: vi.fn().mockResolvedValue({
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    delete: apagarFoto,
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

import { supabase } from '@/integrations/supabase/client';
import { FILA_MAX_REGISTROS, pontoOfflineService } from '../pontoOfflineService';

const invoke = supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;
const MOTIVO = 'Só a própria pessoa, o RH ou o gestor registra este ponto';
const batida = (timestamp = '2026-12-01T08:00:00Z') => ({
  tipo: 'entrada' as const,
  colaborador_id: 'c1',
  empresa_id: 'e1',
  timestamp,
  dispositivoId: 'dev-1',
  latitude: -23,
  longitude: -46,
  foto_base64: 'data:foto',
});
const recusar = (code: string) =>
  invoke.mockImplementationOnce(async (_f: string, { body }: { body: { registros: { id: string }[] } }) => ({
    data: {
      success: true,
      success_count: 0,
      error_count: body.registros.length,
      details: body.registros.map((r) => ({ id: r.id, error: MOTIVO, code })),
    },
    error: null,
  }));

describe('batida recusada por permissão', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T12:00:00Z'));
    localStorage.clear();
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it.each(['FORBIDDEN', 'TENANT_MISMATCH'])('%s: fica na fila, visível e com o motivo', async (code) => {
    await pontoOfflineService.queueRegistro(batida());
    recusar(code);
    await pontoOfflineService.syncOfflineQueue();
    expect(await pontoOfflineService.getRecusadas()).toMatchObject([{ recusa: { motivo: MOTIVO } }]);
  });

  it('não vence em 7 dias: passado o prazo sai só a foto e a localização', async () => {
    await pontoOfflineService.queueRegistro(batida());
    recusar('FORBIDDEN');
    await pontoOfflineService.syncOfflineQueue();
    for (const dia of ['2026-12-20', '2027-02-01']) {
      vi.setSystemTime(new Date(`${dia}T12:00:00Z`));
      recusar('FORBIDDEN');
      await pontoOfflineService.syncOfflineQueue();
    }
    const [guardada] = await pontoOfflineService.getRecusadas();
    expect(guardada).toMatchObject({ timestamp: '2026-12-01T08:00:00Z', recusa: { motivo: MOTIVO } });
    expect(guardada).not.toHaveProperty('latitude');
    expect(guardada).not.toHaveProperty('has_photo_in_idb');
    expect(apagarFoto).toHaveBeenCalledWith('photos', guardada.id);
  });

  it('quem pode registrar entra e envia: a batida sai da fila', async () => {
    await pontoOfflineService.queueRegistro(batida());
    recusar('FORBIDDEN');
    await pontoOfflineService.syncOfflineQueue();
    invoke.mockResolvedValueOnce({
      data: { success: true, success_count: 1, error_count: 0, details: [] },
      error: null,
    });
    await pontoOfflineService.syncOfflineQueue();
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
  });

  it('fila cheia tira primeiro as que não foram recusadas', async () => {
    await pontoOfflineService.queueRegistro(batida());
    recusar('FORBIDDEN');
    await pontoOfflineService.syncOfflineQueue();
    const [recusada] = await pontoOfflineService.getRecusadas();
    for (let i = 0; i < FILA_MAX_REGISTROS; i++)
      await pontoOfflineService.queueRegistro({ ...batida(), foto_base64: null });
    expect(await pontoOfflineService.getQueueSize()).toBe(FILA_MAX_REGISTROS);
    expect((await pontoOfflineService.getRecusadas()).map((r) => r.id)).toEqual([recusada.id]);
  }, 60_000);
});
