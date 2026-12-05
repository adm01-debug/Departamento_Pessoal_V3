import { assert, assertEquals } from 'jsr:@std/assert@1';
import { CONCURRENCY, emLotes, lerTodasAsPaginas } from './lote.ts';

Deno.test('emLotes nunca deixa mais de CONCURRENCY chamadas em voo', async () => {
  let emVoo = 0;
  let pico = 0;
  const itens = Array.from({ length: 12 }, (_, i) => i);
  await emLotes(itens, async () => {
    emVoo++;
    pico = Math.max(pico, emVoo);
    await new Promise((r) => setTimeout(r, 5));
    emVoo--;
  });
  assertEquals(CONCURRENCY, 5);
  assert(pico <= CONCURRENCY, `pico de ${pico} chamadas simultâneas`);
  assertEquals(pico, CONCURRENCY, 'as fatias precisam ocupar a janela inteira');
});

Deno.test('emLotes preserva a ordem dos resultados', async () => {
  const itens = [3, 1, 2, 9, 7, 8, 4, 5, 6, 0];
  const saida = await emLotes(itens, async (n, i) => {
    await new Promise((r) => setTimeout(r, (10 - n) * 0.2));
    return `${i}:${n}`;
  });
  assertEquals(saida, itens.map((n, i) => `${i}:${n}`));
});

Deno.test('emLotes processa a lista inteira, inclusive a última fatia incompleta', async () => {
  const vistos: number[] = [];
  await emLotes([1, 2, 3, 4, 5, 6, 7], async (n) => { vistos.push(n); });
  assertEquals(vistos.sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7]);
});

Deno.test('emLotes recusa concorrência inválida', async () => {
  let falhou = false;
  try { await emLotes([1], async () => 1, 0); } catch { falhou = true; }
  assert(falhou);
});

Deno.test('lerTodasAsPaginas junta as páginas até a incompleta', async () => {
  const total = Array.from({ length: 7 }, (_, i) => i);
  const chamadas: Array<[number, number]> = [];
  const lido = await lerTodasAsPaginas(async (de, ate) => {
    chamadas.push([de, ate]);
    return total.slice(de, ate + 1);
  }, 3);
  assertEquals(lido, total);
  assertEquals(chamadas, [[0, 2], [3, 5], [6, 8]]);
});

Deno.test('lerTodasAsPaginas faz exatamente uma chamada quando cabe na página', async () => {
  let n = 0;
  const lido = await lerTodasAsPaginas(async (de, ate) => { n++; return [de, ate]; }, 1000);
  assertEquals(n, 1);
  assertEquals(lido.length, 2);
});
