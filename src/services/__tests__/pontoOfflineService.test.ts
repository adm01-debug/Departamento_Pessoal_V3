import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: {
      invoke: vi.fn().mockResolvedValue({ data: { success: true, success_count: 1, error_count: 0 }, error: null }),
    },
  },
}));

vi.mock('idb', () => ({
  openDB: vi.fn().mockResolvedValue({
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue(null),
    delete: vi.fn().mockResolvedValue(undefined),
    clear: vi.fn().mockResolvedValue(undefined),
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

import {
  avisoBatidaAguardandoAprovacao,
  avisoBatidaForaDaJanela,
  avisoBatidaRetroativa,
  avisoRecusaRelogio,
  pontoOfflineService,
} from '../pontoOfflineService';

describe('pontoOfflineService.generateIntegrityHash', () => {
  it('returns a non-empty string', async () => {
    const hash = await pontoOfflineService.generateIntegrityHash({
      empresa_id: 'e1',
      colaborador_id: 'c1',
      timestamp: '2024-07-24T08:00:00Z',
      tipo: 'entrada',
      dispositivoId: 'dev-1',
    });
    expect(typeof hash).toBe('string');
    expect(hash.length).toBeGreaterThan(0);
  });

  it('is deterministic for the same input', async () => {
    const data = {
      colaborador_id: 'c1',
      timestamp: '2024-07-24T08:00:00Z',
      tipo: 'entrada',
      dispositivoId: 'dev-1',
    } as const;
    expect(await pontoOfflineService.generateIntegrityHash({ empresa_id: 'e1', ...data })).toBe(
      await pontoOfflineService.generateIntegrityHash({ empresa_id: 'e1', ...data })
    );
  });

  it('differs for different inputs', async () => {
    const h1 = await pontoOfflineService.generateIntegrityHash({
      empresa_id: 'e1',
      colaborador_id: 'c1',
      timestamp: '2024-01-01T08:00:00Z',
      tipo: 'entrada',
      dispositivoId: 'd1',
    });
    const h2 = await pontoOfflineService.generateIntegrityHash({
      empresa_id: 'e2',
      colaborador_id: 'c2',
      timestamp: '2024-01-01T08:00:00Z',
      tipo: 'saida',
      dispositivoId: 'd2',
    });
    expect(h1).not.toBe(h2);
  });

  it('produces a SHA-256 hex string (64 chars)', async () => {
    const hash = await pontoOfflineService.generateIntegrityHash({
      empresa_id: 'e1',
      colaborador_id: 'c1',
      timestamp: '2024-07-24T08:00:00Z',
      tipo: 'saida',
      dispositivoId: 'dev-1',
    });
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('pontoOfflineService.getQueueSize', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('returns 0 when localStorage is empty', async () => {
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
  });

  it('returns 0 on corrupted data', async () => {
    localStorage.setItem('ponto_offline_queue', 'not-valid-encrypted-data');
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
  });
});

describe('pontoOfflineService.syncOfflineQueue', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('returns {synced:0, errors:0} when queue is empty', async () => {
    const result = await pontoOfflineService.syncOfflineQueue();
    expect(result).toEqual({ synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
  });
});

// ─── queueRegistro + syncOfflineQueue (onda 12) ─────────────────────────────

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

describe('pontoOfflineService.queueRegistro', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('gera id e hash, persiste criptografado e dispara evento', async () => {
    const spy = vi.fn();
    window.addEventListener('ponto-offline-updated', spy);
    const entry = await pontoOfflineService.queueRegistro(baseReg);
    expect(entry.id).toBeTruthy();
    expect(entry.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await pontoOfflineService.getQueueSize()).toBe(1);
    expect(spy).toHaveBeenCalled();
    window.removeEventListener('ponto-offline-updated', spy);
  });

  it('reutiliza hash já calculado quando fornecido', async () => {
    const entry = await pontoOfflineService.queueRegistro({ ...baseReg, hash: 'h-fixo' });
    expect(entry.hash).toBe('h-fixo');
  });

  it('foto vai para o IndexedDB e não para a fila local', async () => {
    const entry = await pontoOfflineService.queueRegistro({
      ...baseReg,
      foto_base64: 'data:image/png;base64,AAA',
    });
    expect(entry.foto_base64).toBeNull();
    expect(entry.has_photo_in_idb).toBe(true);
    expect(await pontoOfflineService.getQueueSize()).toBe(1);
  });
});

describe('pontoOfflineService.syncOfflineQueue — caminhos de sincronização', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('dados corrompidos: errors:1, sinaliza filaIlegivel e remove a fila', async () => {
    localStorage.setItem('ponto_offline_queue', 'corrupted-blob');
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({
      synced: 0,
      errors: 1,
      recusadasRelogio: 0,
      foraDaJanela: 0,
      retroativas: 0,
      filaIlegivel: true,
    });
    expect(localStorage.getItem('ponto_offline_queue')).toBeNull();
  });

  it('sucesso total: sincroniza e esvazia a fila', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({ synced: 1, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
  });

  it('falha de comunicação: errors = tamanho da fila e fila preservada', async () => {
    await pontoOfflineService.queueRegistro(baseReg);
    (await mockInvoke()).mockResolvedValueOnce({ data: null, error: { message: 'offline' } });
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({ synced: 0, errors: 1, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    expect(await pontoOfflineService.getQueueSize()).toBe(1);
  });

  it('details: mantém na fila apenas os registros que falharam', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    const b = await pontoOfflineService.queueRegistro({ ...baseReg, timestamp: '2026-01-01T09:00:00Z' });
    const invoke = await mockInvoke();
    invoke.mockImplementationOnce(async (_fn: string, opts: { body: { registros: { id: string }[] } }) => {
      const falhou = opts.body.registros[1];
      return {
        data: { success: true, success_count: 1, error_count: 1, details: [{ id: falhou.id }] },
        error: null,
      };
    });
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({ synced: 1, errors: 1, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 0 });
    expect(await pontoOfflineService.getQueueSize()).toBe(1);
    expect([a.id, b.id]).toHaveLength(2);
  });

  it('recusa do relógio: conta à parte, não vira erro e não volta à fila', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    (await mockInvoke()).mockResolvedValueOnce({
      data: { success: true, success_count: 0, error_count: 1, details: [], rejected_usa_relogio: [{ id: a.id }] },
      error: null,
    });
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({ synced: 0, errors: 0, recusadasRelogio: 1, foraDaJanela: 0, retroativas: 0 });
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
    expect(avisoRecusaRelogio(1)).toContain('relógio da unidade');
  });

  it('batida fora da janela do servidor: recusa definitiva sai da fila e avisa', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    (await mockInvoke()).mockResolvedValueOnce({
      data: {
        success: true,
        success_count: 0,
        error_count: 1,
        details: [],
        rejected_fora_da_janela: [{ id: a.id, code: 'TIMESTAMP_FORA_DA_JANELA' }],
      },
      error: null,
    });
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({ synced: 0, errors: 0, recusadasRelogio: 0, foraDaJanela: 1, retroativas: 0 });
    // Recusa definitiva não volta para a fila: reenviar nunca passaria.
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
    expect(avisoBatidaForaDaJanela(1)).toContain('fora do prazo aceito');
  });

  it('batida retroativa marcada para conferência: conta o aviso sem virar erro', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    (await mockInvoke()).mockResolvedValueOnce({
      data: {
        success: true,
        success_count: 1,
        error_count: 0,
        details: [],
        marcadas_para_conferencia: [{ id: a.id, atraso_horas: 80 }],
      },
      error: null,
    });
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toEqual({ synced: 1, errors: 0, recusadasRelogio: 0, foraDaJanela: 0, retroativas: 1 });
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
    expect(avisoBatidaRetroativa(1)).toContain('conferência do RH');
  });

  it('batida da própria pessoa vira pedido: sai da fila e não conta como registrada', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    (await mockInvoke()).mockResolvedValueOnce({
      data: { success: true, success_count: 1, error_count: 0, details: [], aguardando_aprovacao: [{ id: a.id }] },
      error: null,
    });
    const r = await pontoOfflineService.syncOfflineQueue();
    expect(r).toMatchObject({ synced: 0, errors: 0, aguardandoAprovacao: 1 });
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
    expect(avisoBatidaAguardandoAprovacao(1)).toContain('aprovação');
  });

  it('recusa definitiva preserva a batida que outra aba enfileirou durante o envio', async () => {
    const a = await pontoOfflineService.queueRegistro(baseReg);
    (await mockInvoke()).mockImplementationOnce(async () => {
      // Outra aba enfileira enquanto o lote está no ar.
      await pontoOfflineService.queueRegistro(baseReg);
      return {
        data: {
          success: true,
          success_count: 0,
          error_count: 1,
          details: [],
          rejected_fora_da_janela: [{ id: a.id, code: 'TIMESTAMP_FUTURO' }],
        },
        error: null,
      };
    });
    await pontoOfflineService.syncOfflineQueue();
    expect(await pontoOfflineService.getQueueSize()).toBe(1);
  });
});

describe('QA 314 (CEN-23) — fila offline é fatidada em lotes de 100', () => {
  it('250 registros: 3 chamadas (100, 100, 50) na ordem e synced somado', async () => {
    for (let i = 0; i < 250; i++) {
      await pontoOfflineService.queueRegistro({
        ...baseReg,
        timestamp: new Date(Date.UTC(2026, 0, 1, 8, 0, i)).toISOString(),
      });
    }
    const invoke = await mockInvoke();
    invoke.mockReset();
    invoke.mockImplementation(async (_fn: string, opts: { body: { registros: unknown[] } }) => ({
      data: { success: true, success_count: opts.body.registros.length, error_count: 0 },
      error: null,
    }));

    const r = await pontoOfflineService.syncOfflineQueue();

    expect(invoke).toHaveBeenCalledTimes(3);
    const tamanhos = invoke.mock.calls.map((c) => (c[1] as { body: { registros: unknown[] } }).body.registros.length);
    expect(tamanhos).toEqual([100, 100, 50]);
    expect(r.synced).toBe(250);
    expect(r.errors).toBe(0);
    expect(await pontoOfflineService.getQueueSize()).toBe(0);
  });

  it('falha de transporte na 2ª fatia preserva as fatias não enviadas', async () => {
    for (let i = 0; i < 250; i++) {
      await pontoOfflineService.queueRegistro({
        ...baseReg,
        timestamp: new Date(Date.UTC(2026, 0, 2, 8, 0, i)).toISOString(),
      });
    }
    const invoke = await mockInvoke();
    invoke.mockReset();
    invoke
      .mockImplementationOnce(async (_fn: string, opts: { body: { registros: unknown[] } }) => ({
        data: { success: true, success_count: opts.body.registros.length, error_count: 0 },
        error: null,
      }))
      .mockResolvedValueOnce({ data: null, error: { message: 'offline' } });

    const r = await pontoOfflineService.syncOfflineQueue();

    expect(invoke).toHaveBeenCalledTimes(2);
    expect(r.synced).toBe(100);
    expect(r.errors).toBe(150);
    expect(await pontoOfflineService.getQueueSize()).toBe(150);
  });
});
