import { beforeEach, describe, expect, it, vi } from 'vitest';

const syncMock = vi.fn();
vi.mock('@/services/pontoOfflineService', () => ({
  pontoOfflineService: { syncOfflineQueue: () => syncMock() },
}));

import { limparSessaoLocal, limparSessaoLocalComSync } from '../sessaoLocal';

describe('limparSessaoLocal (QA-054 FA-06)', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    syncMock.mockReset();
    syncMock.mockResolvedValue({});
  });

  it('apaga a fila offline do ponto junto com a sessão', () => {
    localStorage.setItem('ponto_offline_queue', 'blob-cifrado');
    localStorage.setItem('rascunho', 'manter');
    limparSessaoLocal();
    expect(localStorage.getItem('ponto_offline_queue')).toBeNull();
    expect(localStorage.getItem('rascunho')).toBe('manter');
  });

  it('apaga token do Supabase', () => {
    localStorage.setItem('sb-abc-auth-token', 'jwt');
    limparSessaoLocal();
    expect(localStorage.getItem('sb-abc-auth-token')).toBeNull();
  });

  it('sincroniza antes de apagar quando há rede', async () => {
    localStorage.setItem('ponto_offline_queue', 'blob');
    await limparSessaoLocalComSync();
    expect(syncMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('ponto_offline_queue')).toBeNull();
  });

  it('sincroniza mesmo que o envio falhe e ainda assim limpa', async () => {
    localStorage.setItem('ponto_offline_queue', 'blob');
    syncMock.mockRejectedValue(new Error('offline'));
    await limparSessaoLocalComSync();
    expect(localStorage.getItem('ponto_offline_queue')).toBeNull();
  });
});
