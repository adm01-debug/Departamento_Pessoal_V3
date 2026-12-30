import { describe, expect, it, vi, afterEach } from 'vitest';
import { FLUXO_ENTRADAS_DEMONSTRATIVO, serieFluxoEntradasDemonstrativa } from '../pontoFluxoMock';

/**
 * MOCK VISUAL — prova de que o gate LIGA de verdade.
 *
 * O teste irmão (`pontoFluxoMock.test.ts`) trava o desligamento no Vitest; este
 * trava o outro lado: em build de desenvolvimento e com `VITE_PONTO_MOCK=true`,
 * a vitrine é devolvida (cópia, não a constante) e o componente passa a desenhar
 * 15 colunas com 24 entradas — o mesmo contrato do arquivo.
 */
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('mock do Fluxo de Entradas — gate ligado', () => {
  it('devolve a vitrine quando DEV e VITE_PONTO_MOCK=true', () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('MODE', 'development');
    vi.stubEnv('VITE_PONTO_MOCK', 'true');

    const serie = serieFluxoEntradasDemonstrativa();
    expect(serie).not.toBeNull();
    expect(serie).toHaveLength(15);
    expect(serie!.reduce((soma, item) => soma + item.count, 0)).toBe(24);
  });

  it('devolve cópia — ordenar/filtrar não altera a constante', () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('MODE', 'development');
    vi.stubEnv('VITE_PONTO_MOCK', 'true');

    const serie = serieFluxoEntradasDemonstrativa()!;
    serie.reverse();
    serie[0].count = 999;
    expect(FLUXO_ENTRADAS_DEMONSTRATIVO[0]).toEqual({ hour: '06:00', count: 1 });
  });

  it('continua desligado sem a flag, mesmo em DEV', () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('MODE', 'development');
    vi.stubEnv('VITE_PONTO_MOCK', 'false');

    expect(serieFluxoEntradasDemonstrativa()).toBeNull();
  });
});
