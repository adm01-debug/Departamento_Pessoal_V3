import { assert, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));

Deno.test('enviar-relatorio: responde 410 e nao acessa dados', () => {
  assertStringIncludes(src, '410');
  assert(!src.includes('createClient'));
  assert(!src.includes('SERVICE_ROLE'));
});
