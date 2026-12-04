import { assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { mustWrite, tryWrite } from './db-write.ts';

Deno.test('mustWrite devolve data quando a escrita passa', async () => {
  const data = await mustWrite('auditoria:X', Promise.resolve({ data: { id: '1' }, error: null }));
  assertEquals(data, { id: '1' });
});

Deno.test('mustWrite lança com o label quando o banco recusa', async () => {
  const p = Promise.resolve({ data: null, error: { message: 'new row violates row-level security', code: '42501' } });
  await assertRejects(() => mustWrite('auditoria:DCTFWEB_GERADA', p),
    Error, 'auditoria:DCTFWEB_GERADA: new row violates row-level security (42501)');
});

Deno.test('tryWrite devolve ok:false e loga em vez de engolir', async () => {
  const original = console.error;
  const linhas: string[] = [];
  console.error = (m: string) => linhas.push(m);
  try {
    const r = await tryWrite('auditoria:Y', Promise.resolve({ data: null, error: { message: 'permission denied' } }));
    assertEquals(r.ok, false);
    assertEquals(r.error, 'auditoria:Y: permission denied');
    assertEquals(linhas.length, 1);
  } finally {
    console.error = original;
  }
});

Deno.test('tryWrite devolve ok:true quando passa', async () => {
  const r = await tryWrite('auditoria:Z', Promise.resolve({ data: [{ id: 2 }], error: null }));
  assertEquals(r.ok, true);
  assertEquals(r.data, [{ id: 2 }]);
});
