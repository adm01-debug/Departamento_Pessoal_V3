#!/usr/bin/env node
// Etapa 288 (DB-16) -- nenhuma migration nova sem o par `.verify.sql`.
//
// Hoje "a migration rodou" e tudo que se sabe: o workflow so COPIA o sidecar
// quando ele existe (canonical-migrations.yml, `if [ -f ... ]`) e segue adiante
// quando nao existe. Sem sidecar nao ha prova de que o objeto declarado existe
// no banco, e o AGENTS.md secao 5 exige exatamente essa prova.
//
// Regra daqui para frente, nao para tras: o passivo (1091 migrations antigas
// sem sidecar) NAO ganha sidecar retroativo -- um sidecar escrito hoje afirma
// um estado que nao se pode provar. O gate olha para o que entra a partir de
// SIDECAR_DESDE e para o que a PR adiciona.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Corte do passivo: carimbos anteriores a este nao sao cobrados. */
export const CORTE_PADRAO = '20261208000000';

/** Carimbo `AAAAMMDDHHMMSS` do inicio do nome; null quando nao ha carimbo. */
export function carimboDe(nomeArquivo) {
  const m = /^(\d{14})_/u.exec(nomeArquivo);
  return m ? m[1] : null;
}

/** Um `.sql` de migration -- sidecar `.verify.sql` nao conta como migration. */
export function ehMigration(nomeArquivo) {
  return nomeArquivo.endsWith('.sql') && !nomeArquivo.endsWith('.verify.sql');
}

/** Nome do sidecar obrigatorio para uma migration. */
export function sidecarDe(nomeArquivo) {
  return `${nomeArquivo.slice(0, -'.sql'.length)}.verify.sql`;
}

/**
 * Migrations cobradas sem sidecar.
 * @param {object} p
 * @param {string[]} p.migrations   arquivos `.sql` a conferir
 * @param {(nome: string) => boolean} p.existe  se o arquivo existe no repo
 * @param {string|null} p.desde     corte; null = cobra todas as informadas
 * @param {Set<string>} [p.adicionadas] quando presente, ignora o corte e cobra
 *   apenas o que a PR adicionou (uma migration antiga reeditada nao entra)
 */
export function migrationsSemSidecar({ migrations, existe, desde, adicionadas }) {
  return migrations
    .filter(ehMigration)
    .filter((nome) => (adicionadas ? adicionadas.has(nome) : desde === null || (carimboDe(nome) ?? '') >= desde))
    .filter((nome) => !existe(sidecarDe(nome)))
    .sort();
}

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

/** Nomes adicionados no diff contra a base; [] quando o git nao responde. */
export function adicionadasNoDiff(base) {
  try {
    const saida = git(['diff', '--name-status', '--diff-filter=A', `${base}...HEAD`, '--', 'supabase/migrations']);
    return saida
      .split('\n')
      .map((l) => l.trim().split('\t').pop())
      .filter((p) => p?.startsWith('supabase/migrations/'))
      .map((p) => p.split('/').pop());
  } catch {
    return [];
  }
}

function baseDoDiff() {
  const doGithub = process.env.GITHUB_BASE_REF;
  if (doGithub) return `origin/${doGithub}`;
  return 'origin/main';
}

function listarMigrations() {
  try {
    return readdirSync('supabase/migrations').filter((n) => n.endsWith('.sql'));
  } catch {
    return [];
  }
}

function main(argv) {
  const desde = process.env.SIDECAR_DESDE ?? CORTE_PADRAO;
  const migrations = listarMigrations();
  if (!migrations.length) {
    console.error('[audit-sidecar] ::error::supabase/migrations nao encontrado');
    return 1;
  }

  if (argv.includes('--passivo')) {
    const passivo = migrationsSemSidecar({ migrations, existe: existsSync, desde: null });
    console.log(`[audit-sidecar] passivo registrado: ${passivo.length} migration(s) sem sidecar (nao cobradas)`);
    return 0;
  }

  const adicionadas = adicionadasNoDiff(baseDoDiff());
  const cobradas = migrationsSemSidecar({
    migrations,
    existe: (n) => existsSync(`supabase/migrations/${n}`),
    desde,
    adicionadas: adicionadas.length ? new Set(adicionadas) : undefined,
  });

  if (cobradas.length) {
    for (const nome of cobradas) {
      console.error(`[audit-sidecar] ::error::migration ${nome} sem sidecar ${sidecarDe(nome)}`);
    }
    console.error(`[audit-sidecar] ${cobradas.length} migration(s) cobrada(s) sem prova de verificacao`);
    return 1;
  }

  console.log(`[audit-sidecar] OK — nenhuma migration nova sem .verify.sql (corte ${desde})`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
