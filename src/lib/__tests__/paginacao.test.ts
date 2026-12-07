import { describe, it, expect, vi } from 'vitest';
import { lerTodasAsPaginas, MAX_PAGINAS, PAGINA } from '../paginacao';

/** Servidor falso: `paginas` páginas cheias e uma última com `resto` linhas. */
function servidorDe(paginas: number, resto: number) {
  const intervalos: Array<[number, number]> = [];
  const consultar = vi.fn((inicio: number, fim: number) => {
    intervalos.push([inicio, fim]);
    const indice = inicio / PAGINA;
    const linhas = indice < paginas ? PAGINA : resto;
    return Promise.resolve({
      data: Array.from({ length: linhas }, (_, i) => ({ id: inicio + i })),
      error: null,
    });
  });
  return { consultar, intervalos };
}

describe('lerTodasAsPaginas', () => {
  it('junta as páginas em vez de parar na primeira', async () => {
    const { consultar, intervalos } = servidorDe(2, 37);
    const linhas = await lerTodasAsPaginas<{ id: number }>(consultar, 'x');
    expect(linhas).toHaveLength(2 * PAGINA + 37);
    expect(linhas[linhas.length - 1]).toEqual({ id: 2 * PAGINA + 36 });
    expect(intervalos).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('para na primeira página curta', async () => {
    const { consultar, intervalos } = servidorDe(0, 5);
    const linhas = await lerTodasAsPaginas<{ id: number }>(consultar, 'x');
    expect(linhas).toHaveLength(5);
    expect(intervalos).toHaveLength(1);
  });

  it('propaga o erro do banco com o rótulo em vez de devolver lista curta', async () => {
    const consultar = vi.fn().mockResolvedValue({ data: null, error: { message: 'permission denied' } });
    // Mensagem comparada dentro do catch: o `rejects.toThrow(string)` deste
    // ambiente compara contra uma mensagem vazia.
    const erro = await lerTodasAsPaginas(consultar, 'colaboradores').then(
      () => null,
      (e: Error) => e,
    );
    expect(erro?.message).toBe('colaboradores: permission denied');
  });

  it('tem trava de sanidade — não fica em laço infinito', async () => {
    const consultar = vi.fn(() =>
      Promise.resolve({ data: Array.from({ length: PAGINA }, () => ({})), error: null }),
    );
    const erro = await lerTodasAsPaginas(consultar, 'x').then(
      () => null,
      (e: Error) => e,
    );
    expect(erro?.message).toContain(`excedeu ${MAX_PAGINAS * PAGINA} linhas`);
  });
});