import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: vi.fn() } },
}));

const fotos = new Map<string, string>();
vi.mock('idb', () => ({
  openDB: vi.fn().mockResolvedValue({
    put: vi.fn(async (_s: string, v: string, k: string) => void fotos.set(k, v)),
    get: vi.fn(async (_s: string, k: string) => fotos.get(k)),
    delete: vi.fn(async (_s: string, k: string) => void fotos.delete(k)),
    clear: vi.fn(async () => fotos.clear()),
    keys: vi.fn(async () => [...fotos.keys()]),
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
import { pontoOfflineService } from '../pontoOfflineService';

const invoke = supabase.functions.invoke as unknown as ReturnType<typeof vi.fn>;
const bater = (timestamp: string) =>
  pontoOfflineService.queueRegistro({
    tipo: 'entrada',
    colaborador_id: 'c1',
    empresa_id: 'e1',
    dispositivoId: 'dev-1',
    foto_base64: 'data:image/jpeg;base64,AAAA',
    timestamp,
  });

/** Dispara `aoLer` uma vez, no instante em que a fila é lida depois do envio. */
function baterDurante(aoLer: () => void) {
  const original = Storage.prototype.getItem;
  let armado = false;
  const espiao = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, k: string) {
    const valor = original.call(this, k);
    if (armado && k === 'ponto_offline_queue') {
      armado = false;
      aoLer();
    }
    return valor;
  });
  return { armar: () => (armado = true), restaurar: () => espiao.mockRestore() };
}

// A sincronização lê a fila, cifra e regrava; uma batida feita nesse intervalo
// era apagada pela regravação da leitura velha.
describe('pontoOfflineService — batida durante a sincronização', () => {
  beforeEach(() => {
    localStorage.clear();
    fotos.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it.each([
    ['o envio deu certo', 0, 1],
    ['uma batida do envio falhou', 1, 2],
  ])('não perde a batida nem a foto quando %s', async (_caso, falhas, esperado) => {
    await bater('2030-01-01T08:00:00Z');
    const segunda = await bater('2030-01-01T09:00:00Z');
    let nova: ReturnType<typeof bater> | undefined;
    const gancho = baterDurante(() => {
      nova = bater('2030-01-01T12:00:00Z');
    });
    invoke.mockImplementationOnce(async () => {
      gancho.armar();
      const details = falhas ? [{ id: segunda.id }] : [];
      return { data: { success: true, success_count: 2 - falhas, error_count: falhas, details }, error: null };
    });

    await pontoOfflineService.syncOfflineQueue();
    expect(nova).toBeDefined();
    const criada = await nova!;
    gancho.restaurar();

    expect(await pontoOfflineService.getQueueSize()).toBe(esperado);
    expect(fotos.has(criada.id)).toBe(true);
  });
});
