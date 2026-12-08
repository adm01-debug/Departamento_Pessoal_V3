#!/usr/bin/env node

/**
 * Asserção fraca é dívida medida, não proibida — mas só pode diminuir.
 *
 * Conta, por diretório de topo sob `src/`, os blocos `it`/`test` cuja única
 * asserção é `toBeDefined()` ou `toHaveBeenCalled()` **sem argumento**. Essas
 * duas garantem que algo aconteceu, não que aconteceu certo: o teste sobrevive
 * a um payload errado. `toHaveBeenCalledWith`, `toHaveBeenCalledTimes` e
 * `not.toHaveBeenCalled()` são asserções fortes e não entram na conta.
 *
 * O orçamento é por diretório (como em `ratchet-any.mjs`): mover dez
 * asserções fracas de `components/` para `hooks/` não pode zerar o total.
 *
 * Uso:
 *   node scripts/ratchet-weak-assertions.mjs            # falha se algum diretório subiu
 *   node scripts/ratchet-weak-assertions.mjs --write    # atualiza o baseline (só após revisar a redução)
 *   node scripts/ratchet-weak-assertions.mjs --list     # lista os blocos contados, para revisão
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const baselinePath = resolve(root, 'scripts/.weak-assertions-baseline.json');
const write = process.argv.includes('--write');

const FRACAS = ['toBeDefined()', 'toHaveBeenCalled()'];
const FORTES =
  /toHaveBeenCalledWith|toHaveBeenCalledTimes|toHaveBeenNthCalledWith|toHaveBeenLastCalledWith|toHaveBeenCalledOnce|\bnot\.|toBeTruthy|toBeFalsy|toBeNull|toBeUndefined|toBe\(|toEqual|toStrictEqual|toMatchObject|toContain|toMatch\(|toMatchInlineSnapshot|toThrow|toBeInstanceOf|toHaveLength|toHaveProperty|toBeGreater|toBeLess|toBeCloseTo|toBeInTheDocument|toBeVisible|toBeEnabled|toBeDisabled|toHaveAttribute|toHaveClass|toHaveValue|toBeChecked|toBeRequired|toHaveFocus|toHaveTextContent/;

/** Percorre o arquivo devolvendo os corpos dos blocos it/test (strings e comentários ignorados). */
function corposDeTeste(fonte) {
  const corpos = [];
  const inicioBloco = /(?:^|[\s;{}])(?:it|test)(?:\.(?:each|only|skip|concurrent|fails))?\s*\(/g;
  let achado;
  while ((achado = inicioBloco.exec(fonte))) {
    const abreCorpo = fonte.indexOf('{', achado.index);
    if (abreCorpo === -1) continue;
    let profundidade = 0;
    let fim = -1;
    for (let i = abreCorpo; i < fonte.length; i++) {
      const ch = fonte[i];
      if (ch === '/' && fonte[i + 1] === '/') {
        i = fonte.indexOf('\n', i);
        if (i === -1) break;
        continue;
      }
      if (ch === '/' && fonte[i + 1] === '*') {
        i = fonte.indexOf('*/', i + 2);
        if (i === -1) break;
        i += 1;
        continue;
      }
      if (ch === '"' || ch === "'" || ch === '`') {
        for (let j = i + 1; j < fonte.length; j++) {
          if (fonte[j] === '\\') {
            j++;
            continue;
          }
          if (fonte[j] === ch) {
            i = j;
            break;
          }
        }
        continue;
      }
      if (ch === '{') profundidade++;
      else if (ch === '}') {
        profundidade--;
        if (profundidade === 0) {
          fim = i;
          break;
        }
      }
    }
    if (fim > abreCorpo) {
      const ate = fonte.slice(0, achado.index);
      const linha = ate.split('\n').length;
      corpos.push({ linha, corpo: fonte.slice(abreCorpo + 1, fim) });
      inicioBloco.lastIndex = fim;
    }
  }
  return corpos;
}

async function arquivosDeTeste(dir) {
  const saida = [];
  for (const entrada of await readdir(dir, { withFileTypes: true })) {
    const completo = resolve(dir, entrada.name);
    if (entrada.isDirectory()) saida.push(...(await arquivosDeTeste(completo)));
    else if (/\.(test|spec)\.(ts|tsx)$/.test(entrada.name)) saida.push(completo);
  }
  return saida;
}

const arquivos = await arquivosDeTeste(resolve(root, 'src')).catch(() => []);

// Garantia estrutural: zero arquivos de teste indica glob/diretório quebrado —
// sem isto o ratchet reportaria "sem regressão" com baseline intacto.
if (arquivos.length === 0) {
  console.error('❌ [ratchet-weak] nenhum arquivo *.test.ts(x) encontrado em src/ — isso não é normal.');
  process.exit(1);
}

/** @type {Record<string, number>} */
const atual = {};
/** @type {string[]} */
const achados = [];

for (const arquivo of arquivos) {
  const fonte = await readFile(arquivo, 'utf8');
  const relPath = relative(root, arquivo);
  const partes = relPath.split(sep);
  const chave = partes[0] === 'src' ? partes[1] : partes[0];

  for (const { linha, corpo } of corposDeTeste(fonte)) {
    const fracas = FRACAS.reduce((total, matcher) => {
      let n = 0;
      let pos = corpo.indexOf(`.${matcher}`);
      while (pos !== -1) {
        n++;
        pos = corpo.indexOf(`.${matcher}`, pos + matcher.length);
      }
      return total + n;
    }, 0);
    if (fracas === 0 || FORTES.test(corpo)) continue;
    atual[chave] = (atual[chave] ?? 0) + fracas;
    achados.push(`${relPath}:${linha} (${fracas} asserção(ões) fraca(s))`);
  }
}

const totalAtual = Object.values(atual).reduce((a, b) => a + b, 0);

if (process.argv.includes('--list')) {
  console.log(achados.map((a) => `  ${a}`).join('\n'));
  console.log(`\n${achados.length} bloco(s), ${totalAtual} asserção(ões) fraca(s).`);
  process.exit(0);
}

if (write) {
  const ordenado = Object.fromEntries(Object.entries(atual).sort(([a], [b]) => a.localeCompare(b)));
  await writeFile(baselinePath, JSON.stringify(ordenado, null, 2) + '\n');
  console.log(
    `✅ Baseline gravado: ${Object.keys(ordenado).length} diretório(s), ${totalAtual} asserção(ões) fraca(s).`
  );
  process.exit(0);
}

let baseline;
try {
  baseline = JSON.parse(await readFile(baselinePath, 'utf8'));
  if (!baseline || typeof baseline !== 'object' || Object.values(baseline).some((v) => typeof v !== 'number')) {
    throw new Error('esperado um objeto { diretório: número }');
  }
} catch (err) {
  console.error(`❌ Baseline ausente ou inválido em ${relative(root, baselinePath)}: ${err.message}`);
  console.error('   Rode com --write para criar um baseline inicial após revisão.');
  process.exit(1);
}

const falhas = [];
for (const dir of [...new Set([...Object.keys(baseline), ...Object.keys(atual)])].sort()) {
  const antes = baseline[dir] ?? 0;
  const depois = atual[dir] ?? 0;
  if (depois > antes) falhas.push(`  ❌ src/${dir}: ${antes} → ${depois} (+${depois - antes}) — asserção fraca nova`);
}

const totalBaseline = Object.values(baseline).reduce((a, b) => a + b, 0);

if (falhas.length > 0) {
  console.error(`Orçamento de asserção fraca regrediu em ${falhas.length} diretório(s):\n`);
  console.error(falhas.join('\n'));
  console.error('\nBlocos com asserção fraca:');
  console.error(achados.map((a) => `  ${a}`).join('\n'));
  console.error(
    `\nTotal: baseline=${totalBaseline} atual=${totalAtual}. Troque por toHaveBeenCalledWith(...) com o ` +
      'argumento real, ou asserção de efeito (toBeInTheDocument, toEqual, ...). O orçamento é por diretório.'
  );
  process.exit(1);
}

console.log(
  `✅ Asserção fraca sem regressão (baseline=${totalBaseline}, atual=${totalAtual}` +
    (totalAtual < totalBaseline ? `, -${totalBaseline - totalAtual} — rode --write para gravar` : '') +
    ').'
);
