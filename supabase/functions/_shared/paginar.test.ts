import { assert, assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { PAGINA_LEITURA, paginar } from './paginar.ts';

Deno.test('paginar devolve tudo e para na página incompleta', async () => {
  const total = PAGINA_LEITURA * 2 + 7;
  const chamadas: Array<[number, number]> = [];
  const linhas = await paginar<number>((inicio, fim) => {
    chamadas.push([inicio, fim]);
    const dados = Array.from({ length: Math.max(0, Math.min(fim, total - 1) - inicio + 1) }, (_, i) => inicio + i);
    return Promise.resolve({ data: dados, error: null });
  }, 'teste');
  assertEquals(linhas.length, total);
  assertEquals(chamadas.length, 3);
  assertEquals(chamadas[0], [0, PAGINA_LEITURA - 1]);
});

Deno.test('paginar não perde linha quando a lista é múltipla exata da página', async () => {
  const total = PAGINA_LEITURA;
  const linhas = await paginar<number>((inicio, fim) => {
    const dados = Array.from({ length: Math.max(0, Math.min(fim, total - 1) - inicio + 1) }, (_, i) => inicio + i);
    return Promise.resolve({ data: dados, error: null });
  }, 'teste');
  assertEquals(linhas.length, total);
});

Deno.test('paginar devolve lista vazia sem erro quando não há linha', async () => {
  const linhas = await paginar<number>(() => Promise.resolve({ data: [], error: null }), 'teste');
  assertEquals(linhas.length, 0);
});

Deno.test('paginar estoura com rótulo quando a consulta falha', async () => {
  await assertRejects(
    () => paginar<number>(() => Promise.resolve({ data: null, error: { message: 'timeout' } }), 'colaboradores'),
    Error,
    'colaboradores: timeout',
  );
});

Deno.test('paginar não aceita erro silencioso na segunda página', async () => {
  let chamada = 0;
  await assertRejects(
    () =>
      paginar<number>(() => {
        chamada++;
        if (chamada === 1) {
          return Promise.resolve({ data: Array.from({ length: PAGINA_LEITURA }, (_, i) => i), error: null });
        }
        return Promise.resolve({ data: null, error: { code: '57014' } });
      }, 'colaboradores'),
    Error,
    'colaboradores: 57014',
  );
  assert(chamada === 2);
});