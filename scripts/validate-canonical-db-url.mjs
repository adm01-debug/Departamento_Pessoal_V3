import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const CANONICAL_PROJECT_REF = process.env.CANONICAL_SUPABASE_REF ?? 'frjbfeamybqsejlvmqbl';

/**
 * Reescreve a senha crua da autoridade como percent-encoded, para que o libpq
 * leia o mesmo host que o parser do Node. Só trata `@`: `:` dentro da senha já
 * falha no `new URL` (o Node rejeita porta inválida), e `/`/`?`/`#` fecham a
 * autoridade antes da senha — esses casos continuam sendo recusados.
 *
 * `postgresql://postgres:pa@ss@host:5432/postgres`
 *   → autoridade `postgres:pa@ss@host:5432`, último `@` em `ss|@host`
 *   → parte à esquerda `postgres:pa@ss`, primeiro `:` em `postgres|:pa@ss`
 *   → senha `pa@ss` → `pa%40ss`, usuário intacto.
 */
export function escaparSenhaCrua(raw) {
  const esquema = raw.indexOf('://');
  if (esquema < 0) return { value: raw, unescaped: false };
  const inicio = esquema + 3;
  const fim = raw.slice(inicio).search(/[/?#]/);
  const fimAutoridade = fim < 0 ? raw.length : inicio + fim;
  const autoridade = raw.slice(inicio, fimAutoridade);
  const ultimoAt = autoridade.lastIndexOf('@');
  if (ultimoAt < 0) return { value: raw, unescaped: false };
  const credencial = autoridade.slice(0, ultimoAt);
  const primeiroDoisPontos = credencial.indexOf(':');
  if (primeiroDoisPontos < 0) return { value: raw, unescaped: false };
  const senha = credencial.slice(primeiroDoisPontos + 1);
  if (!senha.includes('@')) return { value: raw, unescaped: false };
  const usuario = credencial.slice(0, primeiroDoisPontos);
  const novaSenha = senha.replaceAll('@', '%40');
  const value =
    raw.slice(0, inicio) +
    `${usuario}:${novaSenha}${autoridade.slice(ultimoAt)}` +
    raw.slice(fimAutoridade);
  return { value, unescaped: true };
}

export function validateCanonicalDbUrl(raw) {
  if (!raw || typeof raw !== 'string') throw new Error('SUPABASE_DB_URL ausente');

  const { value: reescrita, unescaped } = escaparSenhaCrua(raw);

  let url;
  try {
    url = new URL(reescrita);
  } catch {
    throw new Error('SUPABASE_DB_URL não é uma URI válida');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('SUPABASE_DB_URL deve usar postgresql://');
  }
  // O libpq corta a autoridade no PRIMEIRO `@`; o Node corta no ÚLTIMO. Quando o
  // `@` cru está DENTRO da senha (`user:pa@ss@host`), o escaparSenhaCrua acima
  // reescreve tudo entre `user:` e o último `@` como senha percent-encoded, e os
  // dois parsers leem o mesmo host. Sem isso o libpq leria `@host` como socket
  // Unix abstrato e o psql morreria com "connection refused" — foi a falha de
  // 26/11 a 01/12/2026. Se a forma da autoridade não permitir separar usuário de
  // senha, cai no gate estrito abaixo.
  if (!raw.includes('://')) {
    throw new Error('SUPABASE_DB_URL deve ter autoridade (postgresql://usuario:senha@host:porta/postgres)');
  }
  const autoridade = reescrita.slice(reescrita.indexOf('://') + 3).split(/[/?#]/, 1)[0];
  const hostLibpq = autoridade.includes('@')
    ? autoridade.slice(autoridade.indexOf('@') + 1)
    : autoridade;
  if (hostLibpq.toLowerCase() !== url.host.toLowerCase()) {
    throw new Error(
      'SUPABASE_DB_URL tem caractere sem escape na autoridade: o psql leria outro host. Use %40 no lugar de @, %3A no lugar de : e %2F no lugar de / dentro da senha',
    );
  }
  if (!url.password) throw new Error('SUPABASE_DB_URL não contém senha');
  if (url.pathname !== '/postgres') throw new Error('SUPABASE_DB_URL deve apontar para o database postgres');
  const sslmode = url.searchParams.get('sslmode');
  if (!['require', 'verify-ca', 'verify-full'].includes(sslmode ?? '')) {
    throw new Error('SUPABASE_DB_URL deve exigir TLS com sslmode=require, verify-ca ou verify-full');
  }
  // O libpq (psql) deixa a query string sobrescrever o que é validado aqui
  // (host/hostaddr/port/dbname/user/password) e, com sslmode repetido, usa o
  // ÚLTIMO — este validador lia o primeiro. Sem isto, uma URL aprovada como
  // "canônica com TLS" conectava em outro servidor, sem TLS.
  const overrides = ['host', 'hostaddr', 'port', 'dbname', 'user', 'password'].filter((key) =>
    url.searchParams.has(key),
  );
  if (overrides.length > 0 || url.searchParams.getAll('sslmode').length !== 1) {
    throw new Error('SUPABASE_DB_URL não pode sobrescrever host, porta, database, usuário ou sslmode na query string');
  }

  const directHost = `db.${CANONICAL_PROJECT_REF}.supabase.co`;
  // O diagnóstico de catálogo (canonical-sql-diag.yml com allow_pii=false) conecta
  // com a credencial do auditor em vez do admin: o próprio script já roda
  // `SET LOCAL ROLE ci_auditor` (scripts/diag/run-sql-diag.mjs:225), então conectar
  // como admin ali não acrescenta privilégio nenhum, só risco. `ci_auditor` é a
  // única role de LOGIN criada por migration (20261015160000:19).
  const ALLOWED_USERS = ['postgres', 'ci_auditor'];
  const isDirect = url.hostname === directHost && ALLOWED_USERS.includes(url.username);
  const isPooler = url.hostname.endsWith('.pooler.supabase.com') &&
    ALLOWED_USERS.some((user) => url.username === `${user}.${CANONICAL_PROJECT_REF}`);
  if (!isDirect && !isPooler) {
    throw new Error('SUPABASE_DB_URL não pertence ao projeto canônico');
  }

  const safeTarget = `${isDirect ? 'direct' : 'pooler'}:${url.hostname}:${url.port || '5432'}:${url.pathname}`;
  return {
    projectRef: CANONICAL_PROJECT_REF,
    connectionKind: isDirect ? 'direct' : 'pooler',
    role: url.username,
    hostFingerprint: createHash('sha256').update(safeTarget).digest('hex').slice(0, 16),
    tls: sslmode,
    // URI com a senha percent-encoded (WHATWG). O painel do Supabase monta a
    // connection string colando a senha crua: uma senha com `@` (ou `/`, `:`,
    // `#`, `?`) vira `user:pa@ss@host`, e o libpq, que corta no PRIMEIRO `@`,
    // lê host `@host` -- um socket Unix do namespace abstrato -- e falha com
    // "connection to server on socket "@host/.s.PGSQL.5432"". O `new URL` acima
    // corta no ÚLTIMO `@` e acerta; `href` devolve a mesma conexão escrita de
    // um jeito que o libpq também entende. Nunca logar este valor.
    normalizedUrl: url.href,
  };
}

// realpath: chamado por um caminho com symlink, import.meta.url (já resolvido)
// não batia com argv[1] e o gate saía com 0 sem validar nada.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const result = validateCanonicalDbUrl(process.env.SUPABASE_DB_URL);
    // --emit-normalized: só a URI normalizada, para o workflow reexportar
    // SUPABASE_DB_URL mascarada. O modo padrão continua imprimindo o JSON sem
    // segredo (o normalizedUrl fica fora dele de propósito).
    if (process.argv.includes('--emit-normalized')) {
      process.stdout.write(`${result.normalizedUrl}\n`);
    } else {
      const { normalizedUrl: _omitido, ...semSegredo } = result;
      process.stdout.write(`${JSON.stringify(semSegredo)}\n`);
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
