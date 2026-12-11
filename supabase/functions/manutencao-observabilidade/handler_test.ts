import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { handler } from './index.ts';

// Só o que decide ANTES de qualquer acesso ao banco: método, origem e ambiente.
// A autorização de admin e as rotinas dependem de Postgres e ficam fora daqui;
// o contrato de entrada não pode regredir.

function semAmbiente(fn: () => Promise<void>) {
  return async () => {
    const nomes = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY'];
    const antes = nomes.map((n) => Deno.env.get(n));
    nomes.forEach((n) => Deno.env.delete(n));
    try {
      await fn();
    } finally {
      nomes.forEach((n, i) => {
        const v = antes[i];
        if (v !== undefined) Deno.env.set(n, v);
      });
    }
  };
}

Deno.test('OPTIONS responde ao preflight', async () => {
  const res = await handler(new Request('http://localhost/manutencao-observabilidade', { method: 'OPTIONS' }));
  assertEquals(res.status, 204);
});

Deno.test('GET e recusado: so POST', async () => {
  const res = await handler(new Request('http://localhost/manutencao-observabilidade', { method: 'GET' }));
  assertEquals(res.status, 405);
  await res.body?.cancel();
});

Deno.test('origem nao autorizada e barrada antes de tudo', async () => {
  const res = await handler(
    new Request('http://localhost/manutencao-observabilidade', {
      method: 'POST',
      headers: { Origin: 'https://site-estranho.example', 'Content-Type': 'application/json' },
      body: '{"acao":"estado"}',
    }),
  );
  assertEquals(res.status, 403);
  await res.body?.cancel();
});

Deno.test(
  'sem ambiente do Supabase nao opera, nunca abre sem verificar',
  semAmbiente(async () => {
    const res = await handler(
      new Request('http://localhost/manutencao-observabilidade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer x' },
        body: '{"acao":"estado"}',
      }),
    );
    // CSRF pode recusar primeiro (403) ou o ambiente ausente (503): nos dois
    // casos a rotina de manutenção não executa.
    assertEquals([403, 503].includes(res.status), true, `status inesperado: ${res.status}`);
    await res.body?.cancel();
  }),
);
