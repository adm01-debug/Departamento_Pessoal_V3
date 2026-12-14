/**
 * Prova que o harness de demonstração ligado em
 * `src/integrations/supabase/client.ts` é inerte fora de dev com opt-in:
 * sob o Vitest (`MODE === 'test'`) os dois gates ficam desligados e cada
 * wrapper devolve o fetch original sem tocar na requisição.
 */
import { describe, expect, it, vi } from 'vitest';
import { gestaoMockFetch, isGestaoMockEnabled } from '@/mocks/gestaoMock';
import { layoutMockFetch, isLayoutMockEnabled } from '@/mocks/layoutMock';

describe('harness de demonstração', () => {
  it('fica desligado sob o Vitest', () => {
    expect(isGestaoMockEnabled()).toBe(false);
    expect(isLayoutMockEnabled()).toBe(false);
  });

  it('gestaoMockFetch delega ao fetch original quando desligado', async () => {
    const original = vi.fn(async () => new Response('ok'));
    const resposta = await gestaoMockFetch(
      'https://exemplo.supabase.co/rest/v1/folhas_pagamento',
      { method: 'GET' },
      original as unknown as typeof fetch
    );
    expect(original).toHaveBeenCalledTimes(1);
    expect(await resposta.text()).toBe('ok');
  });

  it('layoutMockFetch delega ao fetch original quando desligado', async () => {
    const original = vi.fn(async () => new Response('ok'));
    const resposta = await layoutMockFetch(
      'https://exemplo.supabase.co/rest/v1/ferias',
      { method: 'GET' },
      original as unknown as typeof fetch
    );
    expect(original).toHaveBeenCalledTimes(1);
    expect(await resposta.text()).toBe('ok');
  });

  it('a escrita continua passando pelo fetch original quando desligado', async () => {
    const original = vi.fn(async () => new Response(null, { status: 201 }));
    const resposta = await gestaoMockFetch(
      'https://exemplo.supabase.co/rest/v1/folhas_pagamento',
      { method: 'POST', body: '{}' },
      original as unknown as typeof fetch
    );
    expect(original).toHaveBeenCalledTimes(1);
    expect(resposta.status).toBe(201);
  });
});
