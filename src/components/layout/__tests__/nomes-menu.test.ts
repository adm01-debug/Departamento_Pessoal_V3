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
      const atual = mapa.get(item.path) ?? [];
      atual.push(item.label);
      mapa.set(item.path, atual);
    }
  }
  return mapa;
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

const TSX_EM_PAGES = readdirSync(resolve(RAIZ, 'src/pages'), { recursive: true, encoding: 'utf8' })
  .map((f) => String(f).replace(/\\/g, '/'))
  .filter((f) => f.endsWith('.tsx'));

// A página pode estar em src/pages ou em subpasta (src/pages/sst, …).
function arquivoDaPagina(componente: string): string | undefined {
  const direto = `src/pages/${componente}.tsx`;
  if (existsSync(resolve(RAIZ, direto))) return direto;
  const aninhado = TSX_EM_PAGES.find((f) => f.endsWith(`/${componente}.tsx`));
  return aninhado ? `src/pages/${aninhado}` : undefined;
}

// Texto que fica entre a abertura de `tag` e o fim da sua tag, contando as
// chaves para não parar num `>` dentro de `icon={<Flame />}`.
function conteudoDaTag(fonte: string, tag: string): string | undefined {
  const inicio = fonte.indexOf(`<${tag}`);
  if (inicio < 0) return undefined;
  let chaves = 0;
  for (let i = inicio + tag.length + 1; i < fonte.length; i += 1) {
    const c = fonte[i];
    if (c === '{') chaves += 1;
    else if (c === '}') chaves -= 1;
    else if (c === '>' && chaves === 0) return fonte.slice(inicio, i + 1);
  }
  return undefined;
}

const TITLE_LITERAL = /\btitle=(?:"([^"]*)"|'([^']*)'|\{`([^`$]*)`\})/g;

function tituloLiteral(fonte: string, tag: string): string | undefined {
  const tag_ = conteudoDaTag(fonte, tag);
  if (!tag_) return undefined;
  const m = TITLE_LITERAL.exec(tag_);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

function tituloDaPagina(componente: string): string | undefined {
  const caminho = arquivoDaPagina(componente);
  if (!caminho) return undefined;
  const fonte = ler(caminho);
  return tituloLiteral(fonte, 'PageTitle') ?? tituloLiteral(fonte, 'PageLayout');
}

// Páginas cujo título não é o nome do menu, por decisão registrada.
const ISENTAS = new Set(['/dashboard', '/ponto', '/avaliacao']);

const casos = [...rotulosDoMenu.entries()]
  .filter(([path]) => !ISENTAS.has(path))
  .map(([path, rotulos]) => {
    const componente = paginasDoApp.get(path);
    const titulo = componente ? tituloDaPagina(componente) : undefined;
    return { path, rotulos, componente, titulo };
  })
  .filter((c) => c.titulo !== undefined);

describe('E147 — menu, título da tela e aba do navegador usam o mesmo nome', () => {
  it('cobre as telas de menu com título literal', () => {
    expect(casos.length).toBeGreaterThanOrEqual(35);
  });

  it.each(casos.map((c) => [c.path, c.rotulos, c.titulo] as const))(
    '%s usa o rótulo do menu',
    (_path, rotulos, titulo) => {
      // O rótulo do menu é o nome oficial; tela e aba podem ser o título longo
      // da página, mas nunca um terceiro nome. Aceita igual ou um prefixo do menu.
      const prefixo = rotulos.some((r) => titulo === r || titulo!.startsWith(`${r} `));
      const cod = (v: string) => [...v].map((c) => c.charCodeAt(0)).join(',');
      expect(prefixo, `${_path} menu=${JSON.stringify(rotulos)} tela=${JSON.stringify(titulo)} codes=${cod(titulo!)}`).toBe(true);
    }
  );
});
