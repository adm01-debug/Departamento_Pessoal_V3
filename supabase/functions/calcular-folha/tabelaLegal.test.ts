// Folha de competência sem tabela oficial: a função responde 422 com o motivo e
// NÃO grava nada. Antes gravava o cabeçalho como 'calculada' com total zero e só
// depois o INSS recusava o ano.
import { assertEquals, assertStringIncludes } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { EMPRESA } from '../_shared/supabaseFalso.ts';
import { definirPoliticaParaTeste } from '../_shared/tabelasLegais.ts';
import { handler } from './index.ts';

const parte = (o: unknown) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const TOKEN = `${parte({ alg: 'HS256' })}.${parte({ sub: 'u', aal: 'aal2' })}.x`;

Deno.test('calcular-folha, na opção de recusar: 01/2027 sem portaria responde 422 e não toca em tabela nenhuma', async () => {
  const ambiente = { SUPABASE_URL: 'http://supabase.teste', SUPABASE_SERVICE_ROLE_KEY: 's', SUPABASE_ANON_KEY: 'p' };
  for (const [k, v] of Object.entries(ambiente)) Deno.env.set(k, v);
  definirPoliticaParaTeste('recusar');
  const chamadas: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = ((entrada: string | URL | Request, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const { pathname } = new URL(req.url);
    if (pathname === '/auth/v1/user') return Promise.resolve(Response.json({ id: 'u', aud: 'authenticated' }));
    chamadas.push(`${req.method} ${pathname}`);
    return Promise.resolve(Response.json([]));
  }) as typeof fetch;
  try {
    const res = await handler(
      new Request('http://localhost/calcular-folha', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://departamento-pessoal-v3.vercel.app',
          Authorization: `Bearer ${TOKEN}`,
        },
        body: JSON.stringify({ empresa_id: EMPRESA, competencia: '2027-01' }),
      }),
    );
    const corpo = await res.json();
    assertEquals([res.status, corpo.error?.code], [422, 'TABELA_LEGAL_AUSENTE']);
    assertStringIncludes(corpo.error.message, 'INSS e salário-família para 01/2027');
    assertEquals(chamadas, []);
  } finally {
    definirPoliticaParaTeste();
    globalThis.fetch = original;
    for (const k of Object.keys(ambiente)) Deno.env.delete(k);
  }
});
