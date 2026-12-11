import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { handler } from './index.ts';

function comAmbiente(vars: Record<string, string | undefined>, fn: () => Promise<void>) {
  return async () => {
    const antes: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(vars)) {
      antes[k] = Deno.env.get(k);
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
    try {
      await fn();
    } finally {
      for (const [k, v] of Object.entries(antes)) {
        if (v === undefined) Deno.env.delete(k);
        else Deno.env.set(k, v);
      }
    }
  };
}

Deno.test('OPTIONS responde ao preflight sem processar', async () => {
  const res = await handler(new Request('http://localhost/webpush-key', { method: 'OPTIONS' }));
  assertEquals(res.status, 204);
});

Deno.test('so aceita GET', async () => {
  const res = await handler(new Request('http://localhost/webpush-key', { method: 'POST' }));
  assertEquals(res.status, 405);
  await res.body?.cancel();
});

Deno.test(
  'sem o par VAPID configurado responde 503 fail-closed',
  comAmbiente({ VAPID_PUBLIC_KEY: undefined, VAPID_PRIVATE_KEY: undefined }, async () => {
    const res = await handler(new Request('http://localhost/webpush-key'));
    assertEquals(res.status, 503);
    await res.body?.cancel();
  }),
);

Deno.test(
  'com so a metade publica configurada continua 503 (a privada e requisito)',
  comAmbiente({ VAPID_PUBLIC_KEY: 'publica', VAPID_PRIVATE_KEY: undefined }, async () => {
    const res = await handler(new Request('http://localhost/webpush-key'));
    assertEquals(res.status, 503);
    await res.body?.cancel();
  }),
);

Deno.test(
  'configurado devolve so a chave publica, cacheavel, sem vazar a privada',
  comAmbiente({ VAPID_PUBLIC_KEY: 'chave-publica-teste', VAPID_PRIVATE_KEY: 'chave-privada-teste' }, async () => {
    const res = await handler(new Request('http://localhost/webpush-key'));
    assertEquals(res.status, 200);
    assertEquals(res.headers.get('Cache-Control'), 'public, max-age=300');
    const texto = await res.text();
    assertEquals(JSON.parse(texto), { publicKey: 'chave-publica-teste' });
    assertEquals(texto.includes('chave-privada-teste'), false);
  }),
);
