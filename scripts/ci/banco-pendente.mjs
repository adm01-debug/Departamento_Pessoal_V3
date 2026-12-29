#!/usr/bin/env node
// Migration que está na main e ainda não está no banco.
//
// Tela e função são publicadas assim que o commit entra na main; o banco só muda quando
// alguém dispara `canonical-migrations.yml`. Este script reprova quando uma migration da
// lista oficial está na main há mais tempo que o prazo e o banco ainda não a tem.
//
// Só lê: a lista em `canonical-migrations.yml`, o registro
// `supabase_migrations.schema_migrations` e a data em que o arquivo entrou na main.
// Sem conseguir ler qualquer um deles, reprova: "não olhei" não é "está em dia".
//
// Uso: DATABASE_URL=... REPO=dono/repo node scripts/ci/banco-pendente.mjs

import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lerLedger } from '../audit-migrations-ledger.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const LISTA_OFICIAL = path.join(RAIZ, '.github', 'workflows', 'canonical-migrations.yml');

/** Prazo entre a migration entrar na main e estar no banco. */
export const LIMITE_MINUTOS_PADRAO = 30;

/** Arquivos ativos do bloco `for migration in \ ... do`, na ordem da lista. */
export function arquivosDaLista(texto) {
  const linhas = texto.split(/\r?\n/);
  const inicio = linhas.findIndex((l) => /for\s+migration\s+in\s*\\?\s*$/.test(l));
  if (inicio === -1) throw new Error('bloco "for migration in" não encontrado: o formato da lista oficial mudou');
  const arquivos = [];
  for (const linha of linhas.slice(inicio + 1)) {
    const l = linha.trim();
    if (l === 'do' || l.startsWith('do ')) break;
    const nome = l.replace(/\\$/, '').trim();
    if (/^\d+_[\w-]+\.sql$/.test(nome)) arquivos.push(nome);
  }
  if (arquivos.length === 0) throw new Error('a lista oficial está vazia');
  return arquivos;
}

/**
 * @param {{ lista: string[], ledger: string[], entrouEm: (arquivo: string) => number, agora: number, limiteMin?: number }} e
 * @returns {{ arquivo: string, minutos: number, vencida: boolean }[]} o que falta no banco
 */
export function pendentes({ lista, ledger, entrouEm, agora, limiteMin = LIMITE_MINUTOS_PADRAO }) {
  const noBanco = new Set(ledger);
  return lista
    .filter((arquivo) => !noBanco.has(arquivo.split('_')[0]))
    .map((arquivo) => {
      const entrada = entrouEm(arquivo);
      if (!Number.isFinite(entrada)) throw new Error(`não achei quando ${arquivo} entrou na main`);
      const minutos = Math.max(0, Math.floor((agora - entrada) / 60_000));
      return { arquivo, minutos, vencida: minutos > limiteMin };
    });
}

function lerBanco() {
  const conexao = process.env.DATABASE_URL;
  if (!conexao) throw new Error('DATABASE_URL ausente: o banco não foi conferido');
  let saida;
  try {
    saida = execFileSync('psql', [conexao, '-X', '-Atq', '-c', 'SELECT version FROM supabase_migrations.schema_migrations'], {
      encoding: 'utf8',
      env: { ...process.env, PGOPTIONS: '-c default_transaction_read_only=on -c statement_timeout=30s', PGCONNECT_TIMEOUT: '15' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    // A mensagem do erro traz a conexão, com a senha: nunca imprimir.
    throw new Error('não consegui ler o registro de migrations do banco');
  }
  const ledger = lerLedger(saida);
  if (ledger.length === 0) throw new Error('o registro de migrations veio vazio');
  return ledger;
}

/** Data do primeiro commit da main que trouxe o arquivo. */
function entrouNaMain(arquivo) {
  const caminho = `repos/${process.env.REPO}/commits?sha=main&per_page=100&path=supabase/migrations/${arquivo}`;
  const datas = JSON.parse(execFileSync('gh', ['api', caminho, '--jq', '[.[].commit.committer.date]'], { encoding: 'utf8' }));
  return Date.parse(datas.at(-1) ?? '');
}

function main() {
  const limiteMin = Number(process.env.LIMITE_MINUTOS ?? LIMITE_MINUTOS_PADRAO);
  const faltam = pendentes({
    lista: arquivosDaLista(readFileSync(LISTA_OFICIAL, 'utf8')),
    ledger: lerBanco(),
    entrouEm: entrouNaMain,
    agora: Date.now(),
    limiteMin,
  });
  const vencidas = faltam.filter((f) => f.vencida);
  const linhas = faltam.length
    ? faltam.map((f) => `- ${f.vencida ? 'VENCIDA' : 'no prazo'}: ${f.arquivo}, na main há ${f.minutos} min`)
    : ['O banco tem tudo o que está na main.'];
  const texto = ['## Banco e main', ...linhas].join('\n');
  console.log(texto);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`);
  if (vencidas.length === 0) return 0;
  console.error(
    `::error::${vencidas.length} migration(s) na main há mais de ${limiteMin} min e fora do banco. ` +
      'Dispare canonical-migrations.yml: validate, apply, verify.'
  );
  return 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main();
  } catch (e) {
    console.error(`::error::banco pendente: NÃO CONFERIDO. ${e.message}`);
    process.exitCode = 1;
  }
}
