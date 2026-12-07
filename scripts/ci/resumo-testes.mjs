#!/usr/bin/env node
// Etapa 284 -- um resumo unico que soma as suites.
//
// O numero que se repete ("7.943 testes passando") e so a camada React: o
// vitest limita o include a src/**, e as suites Deno (Edge Functions e
// supabase/tests) rodam por outro runner, com outro gate e outras condicoes de
// skip. Dizer "a suite passa" escondia que a camada de servidor (folha, ponto,
// holerite, eSocial) foi validada por outro caminho -- ou nao foi.
//
// Escreve no $GITHUB_STEP_SUMMARY uma tabela com as tres suites. Ausencia de
// arquivo vira "nao medido", nunca zero. Suite Deno com caso ignorado reprova:
// e o que transforma o relatorio em gate.

import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * O runner e o `deno`/`vitest` emitem cores quando o destino parece terminal.
 * Medido: `deno test ... > log` grava `^[[33mignored^[[0m` e o parser leria
 * "nao medido" para sempre. Toda leitura passa por aqui.
 */
export function limparAnsi(texto) {
  return String(texto ?? '').replace(/\u001B\[[0-9;]*[A-Za-z]/gu, '');
}

/** Le a linha final `ok | N passed | N failed | N ignored` do `deno test`. */
export function lerResumoDeno(texto) {
  const linhas = limparAnsi(texto).split('\n');
  for (let i = linhas.length - 1; i >= 0; i -= 1) {
    const m = /^ok \| (\d+) passed(?: \([^)]*\))? \| (\d+) failed(?: \| (\d+) ignored)?/u.exec(linhas[i].trim());
    if (m) {
      return { testes: Number(m[1]), falhas: Number(m[2]), ignorados: Number(m[3] ?? 0) };
    }
    const f = /^FAILED \| (\d+) passed(?: \([^)]*\))? \| (\d+) failed(?: \| (\d+) ignored)?/u.exec(linhas[i].trim());
    if (f) {
      return { testes: Number(f[1]), falhas: Number(f[2]), ignorados: Number(f[3] ?? 0) };
    }
  }
  return null;
}

/** Le `Tests  1234 passed | 5 skipped` do vitest. */
export function lerResumoVitest(texto) {
  const linhas = limparAnsi(texto).split('\n');
  for (let i = linhas.length - 1; i >= 0; i -= 1) {
    const m = /Tests\s+(?:(\d+) failed\s*\|\s*)?(\d+) passed(?:\s*\|\s*(\d+) skipped)?/u.exec(linhas[i]);
    if (m) {
      return { testes: Number(m[2]), falhas: Number(m[1] ?? 0), ignorados: Number(m[3] ?? 0) };
    }
  }
  return null;
}

/**
 * Lista os casos ignorados de uma suite Deno, como `<arquivo>::<nome>`.
 * Nome solto nao basta: dois arquivos declaram o mesmo teste de idempotencia
 * com prefixos diferentes, e o arquivo e o que identifica a suite de origem.
 */
export function lerIgnoradosDeno(texto) {
  let arquivo = null;
  const nomes = [];
  for (const bruta of limparAnsi(texto).split('\n')) {
    const linha = bruta.trim();
    const doArquivo = /^running \d+ tests? from (\.\/\S+)/u.exec(linha);
    if (doArquivo) {
      arquivo = doArquivo[1];
      continue;
    }
    const ignorado = /^(.*?) \.\.\. ignored/u.exec(linha);
    if (ignorado && arquivo) nomes.push(`${arquivo}::${ignorado[1].trim()}`);
  }
  return nomes.sort();
}

/** Le a cobertura de linhas de `coverage/coverage-summary.json`. */
export function lerCoberturaLinhas(json) {
  const pct = json?.total?.lines?.pct;
  return typeof pct === 'number' ? pct : null;
}

/** Monta a tabela Markdown; qualquer metrica ausente vira "nao medido". */
export function montarTabela(suites) {
  const cel = (v) => (v === null || v === undefined ? 'não medido' : String(v));
  const linhas = ['| Suíte | Testes | Falhas | Ignorados | Cobertura de linhas |', '|---|---|---|---|---|'];
  for (const s of suites) {
    linhas.push(
      `| ${s.rotulo} | ${cel(s.resumo?.testes)} | ${cel(s.resumo?.falhas)} | ${cel(s.resumo?.ignorados)} | ${cel(s.cobertura)} |`
    );
  }
  return linhas.join('\n');
}

function lerArquivo(caminho) {
  if (!caminho || !existsSync(caminho)) return null;
  try {
    return readFileSync(caminho, 'utf8');
  } catch {
    return null;
  }
}

function opcao(argv, nome) {
  const i = argv.indexOf(nome);
  return i >= 0 ? argv[i + 1] : null;
}

function opcoesDeno(argv) {
  const saida = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] !== '--deno') continue;
    const par = argv[i + 1] ?? '';
    const corte = par.indexOf('=');
    if (corte > 0) saida.push({ rotulo: par.slice(0, corte), arquivo: par.slice(corte + 1) });
  }
  return saida;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const suites = [];

  const logVitest = lerArquivo(opcao(argv, '--vitest'));
  const cobertura = lerArquivo(opcao(argv, '--coverage'));
  let pct = null;
  try {
    pct = cobertura ? lerCoberturaLinhas(JSON.parse(cobertura)) : null;
  } catch {
    pct = null;
  }
  suites.push({ rotulo: 'React (src/**)', resumo: logVitest ? lerResumoVitest(logVitest) : null, cobertura: pct });

  for (const { rotulo, arquivo } of opcoesDeno(argv)) {
    const log = lerArquivo(arquivo);
    suites.push({ rotulo, resumo: log ? lerResumoDeno(log) : null, cobertura: null });
  }

  const tabela = montarTabela(suites);
  const destino = process.env.GITHUB_STEP_SUMMARY;
  if (destino) {
    try {
      const { appendFileSync } = await import('node:fs');
      appendFileSync(destino, `\n### Resumo de testes (etapas 284)\n\n${tabela}\n`);
    } catch {
      // resumo e conveniencia: nao derruba job
    }
  }
  console.log(tabela);

  const comFalhas = suites.filter((s) => (s.resumo?.falhas ?? 0) > 0);
  if (comFalhas.length) {
    for (const s of comFalhas) console.error(`::error::${s.rotulo}: ${s.resumo.falhas} teste(s) falhando`);
    process.exit(1);
  }

  // Ratchet, nao zero absoluto: a main ja tem 20 casos ignorados que dependem
  // de ambiente (contrato de webhook, idempotencia concorrente, timeout 504).
  // Exigir zero derrubaria o CI inteiro no primeiro run e o gate seria
  // desligado na primeira urgencia. Reprova caso NOVO ignorado -- a baseline
  // so pode encolher.
  const caminhoBaseline = opcao(argv, '--baseline') ?? 'scripts/ci/.deno-ignorados-baseline.json';
  let baseline = null;
  try {
    baseline = JSON.parse(readFileSync(caminhoBaseline, 'utf8'));
  } catch {
    baseline = null;
  }
  if (baseline) {
    for (const { rotulo, arquivo } of opcoesDeno(argv)) {
      const log = lerArquivo(arquivo);
      if (!log) continue;
      const permitidos = new Set(baseline.suites?.[rotulo] ?? []);
      const novos = lerIgnoradosDeno(log).filter((nome) => !permitidos.has(nome));
      for (const nome of novos) {
        console.error(`::error::${rotulo}: caso ignorado novo (nao esta na baseline): ${nome}`);
      }
      if (novos.length) process.exitCode = 1;
    }
  }
}
