import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { menuGroups } from '@/components/layout/AppSidebar';

// E147 — o nome do menu é o oficial. Título da página e rótulo do menu
// divergiam em quase metade das telas (/descontos tinha três nomes). Este
// teste lê o código-fonte: os títulos literais de PageTitle/PageLayout e as
// rotas de App.tsx. Página com título em expressão é ignorada.

const RAIZ = process.cwd();
const ler = (rel: string) => readFileSync(resolve(RAIZ, rel), 'utf8');

// Rótulos do menu por rota. Uma rota pode ter dois itens (/sst); qualquer um
// dos dois serve.
const rotulosDoMenu = (() => {
  const mapa = new Map<string, string[]>();
  for (const grupo of menuGroups) {
    for (const item of grupo.items) {
      const atual = mapaget(item.path);
      atual.push(item.label);
    }
  }
  return mapa;
  function mapaget(path: string) {
    const atual = mapa.get(path) ?? [];
    mapa.set(path, atual);
    return atual;
  }
})();

// Rota -> página. Lê `path="…"` e o primeiro `Component={X}` do mesmo Route.
const paginasDoApp = (() => {
  const app = ler('src/App.tsx');
  const mapa = new Map<string, string>();
  for (const m of app.matchAll(/path="([^"]+)"/g)) {
    const path = '/' + m[1].replace(/^\//, '');
    if (mapa.has(path)) continue;
    const seguinte = app.indexOf('Component={', m.index ?? 0);
    if (seguinte < 0 || seguinte - (m.index ?? 0) > 400) continue;
    const comp = /Component=\{(\w+)\}/.exec(app.slice(seguinte));
    if (comp) mapa.set(path, comp[1]);
  }
  return mapa;
})();

function titulosDaPagina(componente: string): string[] {
  // A página pode estar em src/pages ou em subpasta (src/pages/sst, src/pages/portal…).
  const caminho = [
    `src/pages/${componente}.tsx`,
    ...readdirSync(resolve(RAIZ, 'src/pages'), { recursive: true, encoding: 'utf8' })
      .filter((f) => String(f).endsWith(`/${componente}.tsx`))
      .map((f) => `src/pages/${String(f).replace(/\\/g, '/')}`),
  ].find((rel) => existsSync(resolve(RAIZ, rel)));
  if (!caminho) return [];
  const fonte = ler(caminho);
  // Só o título do PageTitle e o do PageLayout contam: um `title=` de botão
  // ou de KpiCard dentro da página não é o título dela.
  const titulos = [...fonte.matchAll(/<PageTitle\b([\s\S]{0,300}?)\/?>/g)].flatMap((m) =>
    [...m[1].matchAll(/\btitle=(?:"([^"]*)"|'([^']*)')/g)].map((t) => t[1] ?? t[2]),
  );
  const inicio = fonte.indexOf('<PageLayout');
  if (inicio >= 0) {
    // A tag pode ter props JSX multilinha com `>` embutido (`icon={<Flame />}`),
    // então o cabeçalho vai até o primeiro `>` seguido de quebra de linha.
    const fim = /\?>\n/.exec(fonte.slice(inicio));
    const cabecalho = fonte.slice(inicio, fim ? inicio + fim.index : inicio + 2000);
    for (const t of cabecalho.matchAll(/\btitle=(?:"([^"]*)"|'([^']*)')/g)) {
      titulos.push(t[1] ?? t[2]);
    }
  }
  return titulos;
}

// Páginas cujo título não é o nome do menu, por decisão registrada.
const ISENTAS = new Set(['/dashboard', '/ponto', '/avaliacao']);

const casos = [...rotulosDoMenu.entries()]
  .filter(([path]) => !ISENTAS.has(path))
  .map(([path, rotulos]) => ({ path, rotulos, componente: paginasDoApp.get(path) }))
  .filter((c) => c.componente && titulosDaPagina(c.componente).length > 0);

describe('E147 — menu, título da tela e aba do navegador usam o mesmo nome', () => {
  it('cobre as telas de menu com título literal', () => {
    expect(casos.length).toBeGreaterThanOrEqual(35);
  });

  it.each(casos.map((c) => [c.path, c.rotulos, c.componente] as const))(
    '%s usa o rótulo do menu',
    (_path, rotulos, componente) => {
      const titulos = titulosDaPagina(componente);
      expect(titulos.length).toBeGreaterThan(0);
      for (const titulo of titulos) {
        expect(rotulos).toContain(titulo);
      }
    },
  );
});
