import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guarda da etapa 300: a proteção contra XSS hoje está correta por disciplina,
 * não por verificação. Os três `dangerouslySetInnerHTML` de produção passam por
 * `sanitizeContractHtml` (`src/utils/sanitizeHtml.ts:194`, DOMPurify com hook
 * `afterSanitizeAttributes`) e o único `innerHTML =` de produção é o banner de
 * configuração inválida de `src/main.tsx`, com string estática.
 *
 * Um quarto `dangerouslySetInnerHTML` sem sanitização (ou um `innerHTML` com
 * valor dinâmico) entra hoje sem nenhum gate. Este teste é esse gate.
 *
 * Sanitizador novo: use uma das funções de `src/utils/sanitizeHtml.ts` e
 * acrescente o nome em `SANITIZADORES` — a lista é fechada de propósito, para
 * que a decisão fique revisável no diff.
 */
const SANITIZADORES = ['sanitizeHtml', 'sanitizeContractHtml'] as const;
const SANITIZADOR_RE = new RegExp(`^(${SANITIZADORES.join('|')})\\s*\\(`);
const RAIZ = 'src';

function arquivosDe(dir: string): string[] {
  return readdirSync(dir).flatMap((nome) => {
    if (nome === '__tests__' || nome === 'tests' || nome === 'test') return [];
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return arquivosDe(caminho);
    return /\.(tsx|ts)$/.test(nome) ? [caminho] : [];
  });
}

/** Extrai cada `__html: <expr>` de `dangerouslySetInnerHTML`. */
function usosDeHtmlCru(fonte: string): string[] {
  const out: string[] = [];
  const re = /dangerouslySetInnerHTML\s*=\s*\{\{\s*__html:\s*([\s\S]*?)\}\s*\}/g;
  for (const m of fonte.matchAll(re)) out.push(m[1].trim().replace(/\s+/g, ' '));
  return out;
}

/**
 * A expressão é segura quando chama um sanitizador direto, ou quando é um
 * identificador cuja declaração no mesmo arquivo passa por um sanitizador.
 */
function expressaoSanitizada(fonte: string, expressao: string): boolean {
  if (SANITIZADOR_RE.test(expressao)) return true;
  if (!/^[A-Za-z_$][\w$]*$/.test(expressao)) return false;
  const declaracao = new RegExp(`(?:const|let|var)\\s+${expressao}\\s*=\\s*([\\s\\S]*?);\\n`).exec(fonte);
  if (!declaracao) return false;
  const corpo = declaracao[1];
  return SANITIZADORES.some((s) => new RegExp(`\\b${s}\\s*\\(`).test(corpo));
}

/** Valor atribuído é literal estático? (string simples ou template sem `${`) */
function valorEhLiteralEstatico(fonte: string, inicio: number): boolean {
  const c = fonte[inicio];
  if (c === '"' || c === "'") return true;
  if (c !== '`') return false;
  const fim = fonte.indexOf('`', inicio + 1);
  return fim > 0 && !fonte.slice(inicio + 1, fim).includes('${');
}

const ARQUIVOS = arquivosDe(RAIZ);
const FONTES = new Map(ARQUIVOS.map((a) => [a, readFileSync(a, 'utf8')] as const));

describe('guarda de XSS (etapa 300)', () => {
  it('a varredura encontra os arquivos do src/ (não passa por vacuidade)', () => {
    expect(ARQUIVOS.length).toBeGreaterThan(100);
    expect([...FONTES.values()].some((f) => f.includes('dangerouslySetInnerHTML'))).toBe(true);
  });

  it('todo dangerouslySetInnerHTML passa por um sanitizador', () => {
    const usos: { arquivo: string; expressao: string }[] = [];
    for (const [arquivo, fonte] of FONTES) {
      for (const expressao of usosDeHtmlCru(fonte)) usos.push({ arquivo, expressao });
    }

    const inseguros = usos
      .filter(({ arquivo, expressao }) => !expressaoSanitizada(FONTES.get(arquivo)!, expressao))
      .map(({ arquivo, expressao }) => `${arquivo}: __html: ${expressao}`);

    expect(inseguros, `HTML cru sem sanitização:\n${inseguros.join('\n')}`).toEqual([]);
    // Cota de uso: hoje são 3. Um uso novo passa pela lista acima e é
    // revisado aqui, não no render.
    expect(usos.length).toBe(3);
  });

  it('nenhum innerHTML recebe valor dinâmico', () => {
    const infratores: string[] = [];
    for (const [arquivo, fonte] of FONTES) {
      if (!fonte.includes('.innerHTML')) continue;
      for (const m of fonte.matchAll(/\.innerHTML\s*=\s*([\s\S])/g)) {
        if (valorEhLiteralEstatico(fonte, (m.index ?? 0) + m[0].length - 1)) continue;
        infratores.push(`${arquivo}: .innerHTML = ${m[1]}…`);
      }
    }
    expect(infratores, `innerHTML dinâmico:\n${infratores.join('\n')}`).toEqual([]);
  });
});
