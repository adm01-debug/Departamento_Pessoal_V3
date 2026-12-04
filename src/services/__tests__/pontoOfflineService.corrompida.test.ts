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

vi.mock('@/services/loggerService', () => ({
  loggerService: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
  },
}));

import { pontoOfflineService } from '../pontoOfflineService';
import { loggerService } from '@/services/loggerService';

const FILA = 'ponto_offline_queue';
const QUARENTENA = 'ponto_offline_queue_corrompida_';

function chavesQuarentena(): string[] {
  return Object.keys(localStorage).filter((k) => k.startsWith(QUARENTENA));
}

describe('pontoOfflineService — fila ilegível preservada em quarentena', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('preserva o blob ilegível em quarentena e sinaliza filaIlegivel', async () => {
    localStorage.setItem(FILA, 'corrupted-blob');

    const r = await pontoOfflineService.syncOfflineQueue();

    expect(r).toEqual({
      synced: 0,
      errors: 1,
      recusadasRelogio: 0,
      foraDaJanela: 0,
      retroativas: 0,
      filaIlegivel: true,
    });
    expect(localStorage.getItem(FILA)).toBeNull();
    const chaves = chavesQuarentena();
    expect(chaves).toHaveLength(1);
    expect(localStorage.getItem(chaves[0])).toBe('corrupted-blob');
  });

  it('não registra o conteúdo da fila no log (LGPD), apenas o tamanho', async () => {
    localStorage.setItem(FILA, 'segredo-do-colaborador');

    await pontoOfflineService.syncOfflineQueue();

    expect(loggerService.error).toHaveBeenCalled();
    const serializado = JSON.stringify(vi.mocked(loggerService.error).mock.calls);
    expect(serializado).not.toContain('segredo-do-colaborador');
    expect(serializado).toContain('bytes');
  });

  it('mantém no máximo 3 cópias em quarentena, descartando a mais antiga', async () => {
    for (const ts of [1, 2, 3]) {
      localStorage.setItem(`${QUARENTENA}${ts}`, `antiga-${ts}`);
    }
    localStorage.setItem(FILA, 'nova-corrompida');

    await pontoOfflineService.syncOfflineQueue();

    const chaves = chavesQuarentena();
    expect(chaves).toHaveLength(3);
    expect(localStorage.getItem(`${QUARENTENA}1`)).toBeNull();
    const maisNova = chaves[chaves.length - 1];
    expect(localStorage.getItem(maisNova)).toBe('nova-corrompida');
  });

  it('fila legível não cria quarentena', async () => {
    await pontoOfflineService.queueRegistro({
      tipo: 'entrada',
      colaborador_id: 'c1',
      empresa_id: 'e1',
      timestamp: '2026-01-01T08:00:00Z',
      dispositivoId: 'dev-1',
    } as never);

    expect(chavesQuarentena()).toHaveLength(0);
  });
});
