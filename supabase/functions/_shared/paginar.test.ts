import { assert, assertEquals, assertRejects } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { LeituraIncompletaError, lerTodasAsPaginas } from './paginar.ts';

const PAGINA = 1000;

/** Simula o PostgREST: devolve no máximo PAGINA linhas por chamada — mesmo
 * quando o cliente pede mais — e o count total na primeira página. */
function tabelaFalsa(total: number) {
  const chamadas: Array<[number, number]> = [];
  const consultar = async (inicio: number, fim: number) => {
    chamadas.push([inicio, fim]);
    const pedidas = fim - inicio + 1;
    const quantas = Math.max(0, Math.min(pedidas, PAGINA, total - inicio));
    const data = Array.from({ length: quantas }, (_, i) => ({ id: inicio + i }));
    return { data, error: null, count: inicio === 0 ? total : null };
  };
  return { consultar, chamadas };
}

Deno.test('lê tabela acima do teto sem perder linha', async () => {
  const { consultar, chamadas } = tabelaFalsa(2500);
  const linhas = await lerTodasAsPaginas(consultar, 'colaboradores');
  assertEquals(linhas.length, 2500);
  assertEquals(chamadas.length, 3);
  assertEquals(linhas[0].id, 0);
  assertEquals(linhas[2499].id, 2499);
});

Deno.test('trata tabela menor que uma página', async () => {
  const { consultar, chamadas } = tabelaFalsa(7);
  const linhas = await lerTodasAsPaginas(consultar, 'x');
  assertEquals(linhas.length, 7);
  assertEquals(chamadas.length, 1);
});

Deno.test('faz a última chamada quando o total é múltiplo exato da página', async () => {
  const { consultar, chamadas } = tabelaFalsa(2000);
  const linhas = await lerTodasAsPaginas(consultar, 'x');
  assertEquals(linhas.length, 2000);
  // 2 páginas cheias + 1 de confirmação vazia.
  assertEquals(chamadas.length, 3);
});

Deno.test('falha quando o servidor corta abaixo do total declarado', async () => {
  // Servidor devolve count=5000 e entrega só 2000, declarando o fim antes:
  // simula o corte silencioso que esta função existe para impedir.
  const consultar = async (inicio: number, fim: number) => {
    if (inicio >= 2000) return { data: [], error: null, count: null };
    return {
      data: Array.from({ length: fim - inicio + 1 }, (_, i) => ({ id: inicio + i })),
      error: null,
      count: inicio === 0 ? 5000 : null,
    };
  };
  const erro = await assertRejects(
    () => lerTodasAsPaginas(consultar, 'colaboradores'),
    LeituraIncompletaError,
  );
  assert(erro.message.includes('2000 de 5000'));
});

Deno.test('falha quando o servidor devolve menos linhas que o count', async () => {
  const consultar = async (inicio: number, fim: number) => ({
    data: Array.from({ length: Math.min(10, fim - inicio + 1) }, (_, i) => ({ id: inicio + i })),
    error: null,
    count: inicio === 0 ? 50 : null,
  });
  const erro = await assertRejects(
    () => lerTodasAsPaginas(consultar, 'colaboradores'),
    LeituraIncompletaError,
  );
  assert(erro.message.includes('10 de 50'));
});

Deno.test('propaga erro do banco com o rótulo', async () => {
  const consultar = async () => ({ data: null, error: { code: '08006' }, count: null });
  await assertRejects(() => lerTodasAsPaginas(consultar, 'colaboradores'), Error, 'colaboradores: 08006');
});

Deno.test('aceita count ausente (sem contagem conferível)', async () => {
  const { consultar } = tabelaFalsa(1500);
  const semCount = async (i: number, f: number) => {
    const r = await consultar(i, f);
    return { ...r, count: null };
  };
  const linhas = await lerTodasAsPaginas(semCount, 'x');
  assertEquals(linhas.length, 1500);
});
