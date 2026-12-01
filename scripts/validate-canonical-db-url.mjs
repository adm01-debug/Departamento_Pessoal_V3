import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const CANONICAL_PROJECT_REF = process.env.CANONICAL_SUPABASE_REF ?? 'frjbfeamybqsejlvmqbl';

export function validateCanonicalDbUrl(raw) {
  if (!raw || typeof raw !== 'string') throw new Error('SUPABASE_DB_URL ausente');

  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('SUPABASE_DB_URL não é uma URI válida');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('SUPABASE_DB_URL deve usar postgresql://');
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
  };
}

// realpath: chamado por um caminho com symlink, import.meta.url (já resolvido)
// não batia com argv[1] e o gate saía com 0 sem validar nada.
if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  try {
    const result = validateCanonicalDbUrl(process.env.SUPABASE_DB_URL);
    process.stdout.write(`${JSON.stringify(result)}\n`);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
