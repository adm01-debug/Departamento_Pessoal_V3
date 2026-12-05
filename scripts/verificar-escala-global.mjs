#!/usr/bin/env node
/**
 * Verificador da ESCALA GLOBAL do Design System.
 *
 * A densidade do produto é definida em UMA régua: a largura do conteúdo usa a
 * página inteira, sem teto em px (`PAGE_WIDTH` em `PageLayout.tsx`). Este
 * script falha se o teto voltar.
 *
 * Histórico: a versão que acompanhava o port também exigia
 * `html { font-size: 125% }` + plugin PostCSS `px→rem`
 * (`scripts/postcss-escala-rem.mjs`). A `main` recusou as duas coisas — a base
 * rem de 20px foi rejeitada junto com o teto de 1400px — então, ao portar,
 * sobraram só as regras que a `main` realmente tem. Ligar o plugin sem a base
 * rem encolheria as caixas com medida em px e criaria duas réguas de densidade
 * na mesma tela; por isso ele segue no repositório sem estar na cadeia.
 *
 * Uso: node scripts/verificar-escala-global.mjs   (npm run verificar:escala)
 */
import { readFileSync } from 'node:fs';

const falhas = [];
const oks = [];

const ler = (caminho) => readFileSync(caminho, 'utf8');

/** Remove comentários: os próprios arquivos citam o que foi removido. */
const semComentarios = (codigo) => codigo.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const indexCss = ler('src/index.css');
if (/(^|[^-\w])zoom\s*:/m.test(indexCss)) {
  falhas.push('src/index.css — `zoom:` encontrado. A escala não pode ser feita por zoom.');
} else {
  oks.push('src/index.css — sem `zoom:` (escala não é feita por zoom)');
}

// ── Página usa a largura toda ───────────────────────────────────────────────
const pageLayout = semComentarios(ler('src/components/layout/PageLayout.tsx'));
if (/max-w-\[1400px\]/.test(pageLayout)) {
  falhas.push('PageLayout.tsx — voltou o teto `max-w-[1400px]` (espaço morto nas laterais em telas largas).');
} else {
  oks.push('PageLayout.tsx — sem teto de largura em px');
}
if (/className=\{cn\('space-y-6 w-full mx-auto'/.test(pageLayout)) {
  oks.push('PageLayout.tsx — a página usa a largura toda (w-full)');
} else {
  falhas.push('PageLayout.tsx — o contêiner da página não está com `w-full`; o conteúdo volta a ficar estreito.');
}

console.log('\n── VERIFICADOR DE ESCALA GLOBAL ──\n');
for (const ok of oks) console.log(`✔ ${ok}`);
for (const falha of falhas) console.log(`✘ ${falha}`);
console.log('');

if (falhas.length > 0) {
  console.log(`RESULTADO: FALHOU — ${falhas.length} regra(s) de escala quebrada(s).\n`);
  process.exit(1);
}
console.log('RESULTADO: OK — a régua de densidade do sistema está íntegra.\n');
