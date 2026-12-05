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

import { pontoOfflineService, tamanhoDaFilaOffline } from '../pontoOfflineService';

const LOCK_KEY = 'ponto_offline_sync_lock';

/**
 * Simula a troca de abas: o estado em memória (flag de sync em andamento) morre
 * junto com a aba, mas o `localStorage` — e o lock — sobrevivem.
 */
async function trocarDeAba() {
  vi.resetModules();
  const mod = await import('../pontoOfflineService');
  return mod.pontoOfflineService;
}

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

describe('pontoOfflineService.syncOfflineQueue — lock entre abas', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('duas sincronizações concorrentes enviam a fila uma única vez', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    const invoke = await mockInvoke();
    invoke.mockResolvedValue({ data: { success: true, success_count: 1, error_count: 0 }, error: null });
    const aba = await trocarDeAba();

    const [a, b] = await Promise.all([aba.syncOfflineQueue(), aba.syncOfflineQueue()]);

    expect(invoke).toHaveBeenCalledTimes(1);
    const ignorados = [a, b].filter((r) => r.ignorado);
    expect(ignorados).toHaveLength(1);
    expect(ignorados[0]).toMatchObject({ synced: 0, errors: 0 });
    // O lock é liberado ao fim do sync: a próxima tentativa pode rodar.
    expect(localStorage.getItem(LOCK_KEY)).toBeNull();
  });

  it('não sincroniza enquanto outra aba detém o lock vigente', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    localStorage.setItem(LOCK_KEY, JSON.stringify({ owner: 'outra-aba', expiresAt: Date.now() + 30_000 }));
    const invoke = await mockInvoke();
    const aba = await trocarDeAba();

    const r = await aba.syncOfflineQueue();

    expect(r).toEqual({ synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0, ignorado: true });
    expect(invoke).not.toHaveBeenCalled();
    expect(await tamanhoDaFilaOffline()).toBe(1);
    // O lock de outra aba não é removido por quem não o detém.
    expect(localStorage.getItem(LOCK_KEY)).toContain('outra-aba');
  });

  it('reivindica o lock quando a lease da outra aba já expirou', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    localStorage.setItem(LOCK_KEY, JSON.stringify({ owner: 'aba-morta', expiresAt: Date.now() - 1_000 }));
    const invoke = await mockInvoke();
    invoke.mockResolvedValueOnce({ data: { success: true, success_count: 1, error_count: 0 }, error: null });
    const aba = await trocarDeAba();

    const r = await aba.syncOfflineQueue();

    expect(r).toEqual({ synced: 1, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(await tamanhoDaFilaOffline()).toBe(0);
  });

  it('libera o lock mesmo quando o envio falha', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    const invoke = await mockInvoke();
    invoke.mockResolvedValueOnce({ data: null, error: { message: 'network down' } });
    const aba = await trocarDeAba();

    const r = await aba.syncOfflineQueue();

    expect(r).toEqual({ synced: 0, errors: 1, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    expect(localStorage.getItem(LOCK_KEY)).toBeNull();
  });
});
