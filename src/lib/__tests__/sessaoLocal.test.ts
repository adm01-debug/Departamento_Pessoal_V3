import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { invokeMock, limparFotosMock } = vi.hoisted(() => ({ invokeMock: vi.fn(), limparFotosMock: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: invokeMock } } }));
vi.mock('idb', () => ({
  openDB: vi.fn().mockResolvedValue({
    put: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue('foto-de-rosto'),
    delete: vi.fn().mockResolvedValue(undefined),
    clear: limparFotosMock,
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

import { pontoOfflineService } from '@/services/pontoOfflineService';
import { enviarOuGuardarBatidas, limparSessaoLocal, limparSessaoLocalComSync } from '../sessaoLocal';

const FILA = 'ponto_offline_queue';
const enfileirar = () =>
  pontoOfflineService.queueRegistro({
    tipo: 'entrada',
    colaborador_id: 'c1',
    empresa_id: 'e1',
    timestamp: new Date().toISOString(),
    dispositivoId: 'dev-1',
    latitude: -23.5,
    longitude: -46.6,
    precisao: 10,
    foto_base64: 'foto-de-rosto',
  });

/** Próximo acesso: devolve o que o aparelho manda para o servidor. */
async function enviadoNoProximoAcesso() {
  invokeMock.mockReset().mockResolvedValue({ data: { success: true, success_count: 1 }, error: null });
  await pontoOfflineService.syncOfflineQueue();
  return invokeMock.mock.calls[0]?.[1].body.registros;
}

describe('limpeza de sessão e fila do ponto', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    invokeMock.mockReset();
    limparFotosMock.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('apaga token do Supabase e preserva rascunho e batidas', () => {
    localStorage.setItem('sb-abc-auth-token', 'jwt');
    localStorage.setItem('rascunho', 'manter');
    localStorage.setItem(FILA, 'fila');
    limparSessaoLocal();
    expect(localStorage.getItem('sb-abc-auth-token')).toBeNull();
    expect(localStorage.getItem('rascunho')).toBe('manter');
    expect(localStorage.getItem(FILA)).toBe('fila');
  });

  it('com rede: envia e não deixa nada no aparelho', async () => {
    await enfileirar();
    invokeMock.mockResolvedValue({ data: { success: true, success_count: 1 }, error: null });
    await limparSessaoLocalComSync();
    expect(invokeMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(FILA)).toBeNull();
  });

  it('sem internet: guarda a batida sem foto e sem GPS, e ela é enviada no próximo acesso', async () => {
    const batida = await enfileirar();
    const rede = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    expect(await enviarOuGuardarBatidas()).toBe(1);
    expect(invokeMock).not.toHaveBeenCalled();
    expect(limparFotosMock).toHaveBeenCalledWith('photos');

    rede.mockReturnValue(true);
    const [enviada] = await enviadoNoProximoAcesso();
    expect(enviada).toMatchObject({ id: batida.id, timestamp: batida.timestamp, hash: batida.hash, tipo: 'entrada' });
    for (const campo of ['latitude', 'longitude', 'precisao', 'foto_base64']) expect(enviada).not.toHaveProperty(campo);
  });

  it('servidor falhou: a batida continua na fila', async () => {
    await enfileirar();
    invokeMock.mockRejectedValue(new Error('503'));
    expect(await enviarOuGuardarBatidas()).toBe(1);
  });

  it('servidor lento: sai no prazo e a falha tardia não devolve foto nem GPS', async () => {
    await enfileirar();
    await enfileirar();
    let responder: (v: unknown) => void = () => undefined;
    invokeMock.mockReturnValue(new Promise((r) => (responder = r)));
    const emVoo = pontoOfflineService.syncOfflineQueue();
    await vi.waitFor(() => expect(invokeMock).toHaveBeenCalled());
    const [a, b] = invokeMock.mock.calls[0][1].body.registros;
    expect(await enviarOuGuardarBatidas()).toBe(2);

    responder({ data: { success: true, success_count: 1, error_count: 1, details: [{ id: b.id }] }, error: null });
    await emVoo;
    const restantes = await enviadoNoProximoAcesso();
    expect(restantes.map((r: { id: string }) => r.id)).toEqual([b.id]);
    expect(a.id).not.toBe(b.id);
    expect(restantes[0]).not.toHaveProperty('latitude');
    expect(restantes[0].foto_base64).toBeUndefined();
  });
});
