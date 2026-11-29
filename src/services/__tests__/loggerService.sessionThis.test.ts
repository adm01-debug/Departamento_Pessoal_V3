import { describe, it, expect, vi } from 'vitest';
import { loggerService } from '../loggerService';

const mockRpc = vi.fn((_fn: string, _args?: unknown) => ({ catch: vi.fn() }));

// O GoTrueClient real usa `this` dentro de getSession. O mock do teste principal
// é uma arrow function e por isso não pegava a chamada sem o objeto.
vi.mock('@/integrations/supabase/client', () => {
  class FakeAuth {
    private initializePromise = Promise.resolve();
    async getSession() {
      await this.initializePromise;
      return { data: { session: { access_token: 'test-token' } } };
    }
  }
  return {
    supabase: {
      auth: new FakeAuth(),
      rpc: (fn: string, args: unknown) => mockRpc(fn, args),
    },
  };
});

describe('loggerService com getSession que depende de this', () => {
  it('grava o erro pela RPC em vez de descartar o lote', async () => {
    await loggerService.error('Falha de tela');

    expect(mockRpc).toHaveBeenCalledWith(
      'log_frontend_error',
      expect.objectContaining({ p_nivel: 'error', p_mensagem: 'Falha de tela' })
    );
  });
});
