#!/usr/bin/env node
/**
 * E-077 · Gate estático de configuração de segurança (sem acesso a banco).
 *
 * Reprova o build quando encontra:
 *   1. Função com `verify_jwt = false` fora da allowlist documentada
 *      (auth-login, auth-gov-br, healthcheck, metrics, webhook, admissao-publica, ingest-ponto-rep — ver supabase/config.toml).
 *   2. CORS wildcard (`Access-Control-Allow-Origin: *`) em edge functions.
 *      Também bloqueia allowlist implícita para qualquer `*.lovable.app/dev`
 *      e comparação de origem por prefixo.
 *   3. Ausência dos security headers em `_shared/contract.ts`.
 *   4. Segredo hardcoded no padrão do migrate-helper (A-015): string hex
 *      longa atribuída a constante com nome de chave/segredo.
 *   5. Service Worker cacheando rota de PII (regressão do E-037).
 *   6. Bypass do bridge: PostgREST cru via `client.base` fora da allowlist —
 *      import relativo, namespace (`import * as`) ou arquivo novo que use o
 *      cliente sem validação do gateway.
 *   7. Bypass de MFA do E2E (QA-058 / CI-19) escapando da guarda de build de
 *      desenvolvimento — leitura direta da variável fora do helper ou guarda
 *      `import.meta.env.DEV` removida de `src/lib/e2eBypassMfa.ts`.
 *   8. CORS afrouxado por variável de ambiente (QA-057 / CI-18):
 *      `EXTRA_ALLOWED_LOCAL_PORTS` ligando o modo local só por existir, ou
 *      `EXTRA_ALLOWED_ORIGINS` ampliando a allowlist fora de ambiente local.
 *
 * Uso: node scripts/audit-security-config.mjs   (exit 1 = reprovado)
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = process.cwd();
const failures = [];
const ok = (m) => console.log(`  ✅ ${m}`);
const fail = (m) => {
  console.error(`  ❌ ${m}`);
  failures.push(m);
};
let sectionStart = 0;
const section = (title) => {
  console.log(title);
  sectionStart = failures.length;
};
const sectionClean = (m) => {
  if (failures.length === sectionStart) ok(m);
};

// ── 1. verify_jwt ──────────────────────────────────────────────────────────
section('1. verify_jwt (config.toml)');
const toml = readFileSync(join(ROOT, 'supabase/config.toml'), 'utf8');
// auth-gov-br: login gov.br pré-autenticação (PR #317) — JWT opcional validado na função.
// disparo-webhooks: serviço-a-serviço, autenticado por x-dispatch-key (HMAC do segredo
// WEBHOOK_DISPATCH_KEY, fail-closed 503 sem ele) — não trafega JWT de usuário.
// webpush-key: devolve só a metade PÚBLICA do par VAPID (a privada nunca sai da
// função), enforceOrigin fail-closed barra origem fora da allowlist e a resposta
// é cacheável — nenhum dado de negócio, nenhuma escrita.
// calendario-api: serviço-a-serviço (RB-005), HMAC de x-timestamp + corpo com
// CALENDARIO_API_SECRETS, fail-closed 503 sem ele — só leitura do calendário.
const JWT_PUBLIC_ALLOWLIST = new Set([
  'auth-login',
  'auth-gov-br',
  'healthcheck',
  'metrics',
  'webhook',
  'admissao-publica',
  'ingest-ponto-rep',
  'disparo-webhooks',
  'calendario-api',
  'webpush-key',
]);
// Parser por linha, não regex de bloco: comentário ou outra chave entre o cabeçalho e o
// verify_jwt, nome entre aspas e indentação escondiam a função do gate.
const fnBlocks = [];
const fnSections = new Set();
let currentFn = null;
for (const raw of toml.split(/\r?\n/)) {
  const line = raw.replace(/#.*$/, '').trim();
  const header = line.match(/^\[\s*(.+?)\s*\]$/);
  if (header) {
    currentFn = header[1].match(/^functions\.["']?([\w-]+)["']?$/)?.[1] ?? null;
    if (currentFn) fnSections.add(currentFn);
    continue;
  }
  const jwt = line.match(/verify_jwt\s*=\s*(true|false)/);
  if (!jwt) continue;
  if (currentFn && line.startsWith('verify_jwt')) fnBlocks.push([line, currentFn, jwt[1]]);
  else if (jwt[1] === 'false') fail(`verify_jwt = false fora de um bloco [functions.<nome>] reconhecível: ${line}`);
}
// eventos-despachante e colaboradores-api (RB-006): serviço-a-serviço, sem JWT de usuário.
// O despachante exige x-cron-secret (PROMO_EVENTOS_CRON_SECRET); a API exige HMAC de
// x-timestamp + corpo (DP_COLABORADORES_API_SECRETS). Ambas fail-closed sem o segredo.
JWT_PUBLIC_ALLOWLIST.add('eventos-despachante').add('colaboradores-api');
for (const [, fn, val] of fnBlocks) {
  if (val === 'false' && !JWT_PUBLIC_ALLOWLIST.has(fn)) {
    fail(`função '${fn}' com verify_jwt=false fora da allowlist ${[...JWT_PUBLIC_ALLOWLIST].join(', ')}`);
  }
}
if (!fnSections.has('migrate-helper')) ok('migrate-helper ausente do config.toml');
else fail('migrate-helper ainda presente no config.toml (A-015)');
sectionClean('verify_jwt deny-by-default preservado');

// ── 2. CORS wildcard em edge functions ─────────────────────────────────────
section('2. CORS wildcard');
const FN_DIR = join(ROOT, 'supabase/functions');
// Guard de false-green: sem funções não há nada para auditar — diretório vazio
// seria um build incompleto silencioso.
const edgeFnDirs = readdirSync(FN_DIR, { withFileTypes: true }).filter(
  (d) => d.isDirectory() && d.name !== '_shared' && existsSync(join(FN_DIR, d.name, 'index.ts'))
);
if (edgeFnDirs.length === 0) {
  fail('supabase/functions/ não contém nenhuma função com index.ts — build incompleto?');
}
// Todo .ts de supabase/functions (módulos auxiliares e _shared incluídos; testes fora):
// um wildcard em helper importado vale tanto quanto no index.ts.
const edgeSources = [...walkTs(FN_DIR)]
  .filter((file) => !/_test\.ts$/.test(file))
  .map((file) => ({ rel: relative(ROOT, file).split(sep).join('/'), src: readFileSync(file, 'utf8') }));
// Cobre 'h': '*', h.set('h', '*'), h['h'] = '*', [['h', '*']], aspas simples/duplas/crase,
// valor em outra linha e fallback (origin ?? '*', cond ? origin : '*'); nome do header sem distinção de caixa.
const corsWild = /Access-Control-Allow-Origin["'`]?\s*\]?\s*[:=,]\s*[^;,\n)}]*?["'`]\*["'`]/i;
// Valor vindo de constante do mesmo arquivo: const ANY = '*' ... 'Access-Control-Allow-Origin': ANY
const corsIdent = /Access-Control-Allow-Origin["'`]?\s*\]?\s*[:=,]\s*([A-Za-z_$][\w$]*)/gi;
const hasCorsWildcard = (src) =>
  corsWild.test(src) ||
  [...src.matchAll(corsIdent)].some(([, id]) =>
    new RegExp(
      `\\b(?:const|let|var)\\s+${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b[^;\\n]*["'\`]\\*["'\`]\\s*;?\\s*$`,
      'm'
    ).test(src)
  );
for (const { rel, src } of edgeSources) {
  if (hasCorsWildcard(src)) fail(`CORS '*' em ${rel}`);
}
sectionClean('nenhum CORS wildcard em edge functions');

// ── 3. Security headers no contrato compartilhado ──────────────────────────
section('3. Security headers (_shared/contract.ts)');
const contract = readFileSync(join(FN_DIR, '_shared/contract.ts'), 'utf8');
const csrf = readFileSync(join(FN_DIR, '_shared/csrf.ts'), 'utf8');
if (
  /\?\s*[^:]+:\s*["']\*["']/.test(contract) ||
  /getCorsHeaders\(\)\s*;[\s\S]*Access-Control-Allow-Origin[^\n]*\*/.test(contract)
) {
  fail('fallback CORS wildcard presente em _shared/contract.ts');
}
if (contract.includes('LOVABLE_HOST_RE') || csrf.includes('LOVABLE_HOST_RE')) {
  fail('allowlist implícita para qualquer subdomínio Lovable presente no contrato/CSRF');
}
if (/source\.startsWith\s*\(/.test(csrf)) {
  fail('comparação de origem por prefixo presente em _shared/csrf.ts');
}
for (const h of ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Strict-Transport-Security']) {
  if (!contract.includes(h)) fail(`header ${h} ausente em _shared/contract.ts`);
}
sectionClean('security headers presentes');

// ── 4. Segredo hardcoded (padrão A-015) ────────────────────────────────────
section('4. Segredos hardcoded em edge functions');
const secretAssign = /(?:KEY|SECRET|TOKEN|PASSWORD)\s*(?::\s*[\w.<>[\]| ]+?)?\s*=\s*["'`][0-9a-f]{32,}["'`]/i;
for (const { rel, src } of edgeSources) {
  if (secretAssign.test(src)) fail(`possível segredo hardcoded em ${rel} (padrão A-015)`);
}
sectionClean('nenhum segredo hardcoded detectado');

// ── 5. Service Worker não cacheia PII (E-037) ──────────────────────────────
section('5. Service Worker (E-037)');
const swPath = join(ROOT, 'public/sw-custom.js');
if (existsSync(swPath)) {
  const sw = readFileSync(swPath, 'utf8');
  if (/CacheOnly/i.test(sw)) fail('sw-custom.js contém estratégia CacheOnly (PII offline)');
  // Exige a DECLARAÇÃO da denylist (const), não menção em comentário —
  // um comentário citando "PII_PATH" não deve satisfazer o gate.
  if (!/const\s+PII_PATH\s*=/.test(sw)) fail('sw-custom.js sem denylist de PII declarada (const PII_PATH = ...)');
  if (/Default:\s*StaleWhileRevalidate/.test(sw)) fail('sw-custom.js com default SWR (cacheia tudo)');
  sectionClean('SW com allowlist estática e sem cache de PII');
} else {
  console.log('  ⏭️  sw-custom.js ausente — nada a verificar');
}

// ── 6. Bypass do bridge via client.base ────────────────────────────────────
// client.base é o PostgREST CRU — sem verifyCsrf, denylist de tabelas nem
// allowlist de RPC do external-db-bridge. Só os casos abaixo são legítimos
// (auth, logs de auditoria que passam por RPC comentada, IP blocking).
// Qualquer NOVO consumidor precisa de revisão de segurança antes de entrar aqui.
section('6. client.base (bypass do bridge)');
const CLIENT_BASE_ALLOWLIST = new Set([
  'src/integrations/supabase/client.ts', // o próprio wrapper principal
  'src/pages/AdminSecurityPage.tsx', // auditoria/segurança (IP blocking, logs)
  'src/hooks/useDataAccessLog.ts', // trilha LGPD — RPC commentada
  'src/services/securityService.ts', // IP blocking / sessões
  'src/services/piiAccessLogService.ts', // record_pii_access via RPC
  'src/components/settings/IPBlockingTab.tsx', // bloqueio de IPs
]);
function* walkTs(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      yield* walkTs(p);
    } else if (/\.(ts|tsx)$/.test(e.name) && !/\.(test|spec|d)\./.test(e.name)) {
      yield p;
    }
  }
}
// Casa import de client.base por qualquer forma: alias '@/...', caminho
// relativo ('../client.base', './client.base') e namespace ('import * as').
// A versão anterior terminava em `['"]]` (um `]` literal a mais) e nunca casava: 0 consumidores.
// Cobre também import dinâmico, re-export (`export ... from`) e especificador com `.ts`.
const baseImportRe = /\b(?:from|import)\s*\(?\s*['"][^'"]*client\.base(?:\.ts)?['"]/;
let baseConsumers = 0;
for (const file of walkTs(join(ROOT, 'src'))) {
  const rel = relative(ROOT, file).split(sep).join('/');
  const src = readFileSync(file, 'utf8');
  if (!baseImportRe.test(src)) continue;
  baseConsumers++;
  if (!CLIENT_BASE_ALLOWLIST.has(rel)) {
    fail(`${rel} importa client.base (PostgREST cru, sem bridge) — fora da allowlist do E-077`);
  }
}
// Também flaga acesso direto a supabaseBase exportado do client.ts principal,
// se aparecer .from() nele fora da allowlist (indicativo de PostgREST cru).
const baseAliasRe = /\.from\(\s*['"]/;
for (const file of walkTs(join(ROOT, 'src'))) {
  const rel = relative(ROOT, file).split(sep).join('/');
  if (CLIENT_BASE_ALLOWLIST.has(rel)) continue;
  const src = readFileSync(file, 'utf8');
  if (!/import\s*\{[^}]*supabaseBase[^}]*\}\s*from\s*['"][^'"]*\bclient(?:\.ts)?['"]/.test(src)) continue;
  // importou supabaseBase do client principal — verifica se usa .from()
  if (baseAliasRe.test(src)) {
    fail(`${rel} usa supabaseBase.from() — PostgREST cru que bypassa a bridge`);
  }
}
sectionClean(`client.base restrito a ${baseConsumers} arquivo(s) da allowlist`);

// ── 7. Variáveis de conveniência não afrouxam o CORS (QA 057) ──────────────
// O furo era: `IS_LOCAL_DEV = ... || !!Deno.env.get("EXTRA_ALLOWED_LOCAL_PORTS")`.
// Basta DEFINIR a variável no projeto de produção para o modo local ligar e
// `http://localhost:<porta>` virar origem válida. O gate trava a regressão:
// a decisão de ambiente tem de passar por `ehAmbienteLocal`, e as origens
// extras por `origensExtrasPermitidas`.
section('7. CORS: modo local e origens extras (QA 057)');
const contractSrc = readFileSync(join(ROOT, 'supabase/functions/_shared/contract.ts'), 'utf8');
if (/IS_LOCAL_DEV\s*=[^;]*EXTRA_ALLOWED_LOCAL_PORTS/s.test(contractSrc)) {
  fail('contract.ts liga IS_LOCAL_DEV pelo isset de EXTRA_ALLOWED_LOCAL_PORTS — modo local em produção');
}
if (!/IS_LOCAL_DEV\s*=\s*ehAmbienteLocal\(/.test(contractSrc)) {
  fail('contract.ts não deriva IS_LOCAL_DEV de ehAmbienteLocal()');
}
if (!/origensExtrasPermitidas\(/.test(contractSrc)) {
  fail('contract.ts não filtra EXTRA_ALLOWED_ORIGINS por origensExtrasPermitidas()');
}
sectionClean('modo local e origens extras exigem sinal positivo de ambiente');

// ── 8. Bypass de MFA do E2E (QA-058) ───────────────────────────────────────
section('8. bypass de MFA do E2E');
// A porta de saída do segundo fator só pode existir atrás de UMA guarda: o
// helper `src/lib/e2eBypassMfa.ts`, que exige `import.meta.env.DEV === true`.
// O bypass era ligado só pela variável existir no build — uma variável marcada
// por engano no painel da Vercel desligava o MFA de TODOS os usuários em
// produção, inclusive nas rotas de admin. Este gate impede a regressão por
// dois caminhos: (i) alguém apaga a guarda do helper; (ii) um arquivo novo lê
// a variável direto, sem passar pelo helper.
const BYPASS_HELPER = 'src/lib/e2eBypassMfa.ts';
const bypassHelperPath = join(ROOT, BYPASS_HELPER);
if (!existsSync(bypassHelperPath)) {
  fail(`${BYPASS_HELPER} não existe — a guarda do bypass de MFA do E2E sumiu`);
} else {
  const helperSrc = readFileSync(bypassHelperPath, 'utf8');
  const semComentariosHelper = (src) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  if (!/import\.meta\.env\.DEV\s*===\s*true/.test(semComentariosHelper(helperSrc))) {
    fail(`${BYPASS_HELPER} não exige import.meta.env.DEV — o bypass passaria a valer em produção`);
  }
  if (!/VITE_E2E_BYPASS_MFA/.test(semComentariosHelper(helperSrc))) {
    fail(`${BYPASS_HELPER} não lê VITE_E2E_BYPASS_MFA — o helper está morto e o bypass foi para outro lugar`);
  }

  // Comentário não executa: `AdminRoute.tsx` e `MfaGate.tsx` citam a variável
  // em docblock para registrar que o bypass mora no helper. Só conta leitura
  // que não está comentada.
  const semComentarios = (src) =>
    src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

  let leitores = 0;
  for (const file of walkTs(join(ROOT, 'src'))) {
    const rel = relative(ROOT, file).split(sep).join('/');
    if (rel === BYPASS_HELPER || rel.includes('__tests__') || rel.endsWith('.test.ts') || rel.endsWith('.test.tsx')) continue;
    const src = readFileSync(file, 'utf8');
    if (!/VITE_E2E_BYPASS_MFA/.test(semComentarios(src))) continue;
    leitores++;
    fail(`${rel} lê VITE_E2E_BYPASS_MFA fora de ${BYPASS_HELPER} — bypass de MFA sem a guarda de build`);
  }
  sectionClean(`bypass de MFA do E2E restrito a ${BYPASS_HELPER} (${leitores} leitor(es) externo(s))`);
}

// ── 9. CORS afrouxado por variável de ambiente (QA-057) ─────────────────────
// Complementa a seção 7 (estrutural, contract.ts) com contagem de usos e cobre o csrf.ts.
section('9. CORS por variável de ambiente');
// O furo: `IS_LOCAL_DEV = … || !!Deno.env.get("EXTRA_ALLOWED_LOCAL_PORTS")` —
// bastava DEFINIR a variável no projeto de produção para o modo "dev local"
// ligar inteiro e `http://localhost:<porta>` passar a ser origem aceita.
// O conserto é o código deixar de confiar no `isset`; este gate impede a volta.
// Contagem, não expressão regular de estrutura: cada variável tem UM único uso
// legítimo (`_extraLocalPorts` escolhe portas, `_extraOrigins` lê as origens).
// Se alguém a usar para ligar `IS_LOCAL_DEV`, a contagem vira 2 e o gate reprova.
const SHARED_CONTRACT = 'supabase/functions/_shared/contract.ts';
const SHARED_CSRF = 'supabase/functions/_shared/csrf.ts';
const semComentarios = (src) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const contar = (src, agulha) => semComentarios(src).split(agulha).length - 1;
const declaracao = (src, nome) => {
  const m = new RegExp(`(?:const|let|var)\\s+${nome}\\s*=\\s*([\\s\\S]*?);`).exec(src);
  return m ? m[1] : null;
};

if (!existsSync(join(ROOT, SHARED_CONTRACT))) {
  fail(`${SHARED_CONTRACT} não existe — o contrato CORS sumiu`);
} else {
  const src = readFileSync(join(ROOT, SHARED_CONTRACT), 'utf8');

  const portas = contar(src, 'EXTRA_ALLOWED_LOCAL_PORTS');
  if (portas > 1) {
    fail(`${SHARED_CONTRACT} usa EXTRA_ALLOWED_LOCAL_PORTS ${portas}x — a variável só pode escolher portas, não ligar o modo local`);
  }

  const origens = contar(src, 'EXTRA_ALLOWED_ORIGINS');
  if (origens > 1) {
    fail(`${SHARED_CONTRACT} usa EXTRA_ALLOWED_ORIGINS ${origens}x — a allowlist extra não pode ganhar um segundo caminho`);
  }

  const extraOrigins = declaracao(src, '_extraOrigins');
  if (extraOrigins === null) {
    fail(`${SHARED_CONTRACT} não declara _extraOrigins — a allowlist extra foi para outro lugar, sem a trava`);
  } else if (!/IS_LOCAL_DEV|origensExtrasPermitidas/.test(extraOrigins)) {
    fail(`${SHARED_CONTRACT} aplica EXTRA_ALLOWED_ORIGINS sem a trava de ambiente — amplia o CORS de produção`);
  }

  const localDev = declaracao(src, 'IS_LOCAL_DEV');
  if (localDev === null && !/function\s+ehAmbienteLocal/.test(src)) {
    fail(`${SHARED_CONTRACT} não declara IS_LOCAL_DEV nem a regra pura — o modo local virou implícito`);
  } else {
    const regra = /function\s+ehAmbienteLocal[\s\S]*?\n\}/.exec(src)?.[0] ?? localDev ?? '';
    if (/EXTRA_ALLOWED/.test(regra)) {
      fail(`${SHARED_CONTRACT} liga o modo local por EXTRA_ALLOWED* — a variável só pode escolher portas`);
    }
    if (!/localhost|127\.0\.0\.1|DP_ENV|SUPABASE_ENV/.test(regra)) {
      fail(`${SHARED_CONTRACT} não tem sinal positivo de ambiente local na regra do modo local`);
    }
  }
}

if (existsSync(join(ROOT, SHARED_CSRF))) {
  const src = readFileSync(join(ROOT, SHARED_CSRF), 'utf8');
  if (contar(src, 'EXTRA_ALLOWED_ORIGINS') > 1) {
    fail(`${SHARED_CSRF} usa EXTRA_ALLOWED_ORIGINS mais de uma vez — caminho paralelo à trava`);
  }
  const extra = declaracao(src, '_extraOrigins');
  if (extra !== null && !/IS_LOCAL_DEV|origensExtrasPermitidas/.test(extra)) {
    fail(`${SHARED_CSRF} aplica EXTRA_ALLOWED_ORIGINS sem a trava de ambiente`);
  }
}
sectionClean('EXTRA_ALLOWED_* restritas a ambiente local');

// ── 10. Segredo hardcoded em código de aplicação e automação (QA-060 / CI-24) ─
// A seção 4 nasceu do incidente A-015 e olhava só `supabase/functions/` e uma
// forma de segredo (hex de 32+). O segredo real que motivou a etapa 059 estava
// em `supabase/functions/migrate-helper/`, mas o gate prometia "ausência de
// segredos hardcoded" para o repositório inteiro. Aqui a varredura passa a
// cobrir `src/`, `scripts/` e `e2e/` (onde um segredo de verdade entra) e
// reconhece as formas que a regex antiga não via: JWT, chave nova do Supabase
// (`sb_secret_`/`sbp_`), base64 longo e cabeçalho PEM.
section('10. Segredo hardcoded em src/, scripts/ e e2e/');
const SEGREDO_EXCECOES = new Set([
  // O próprio gate: os padrões abaixo são regex, não segredo — mas o texto de
  // `sb_secret__` e o cabeçalho PEM aparecem literalmente no arquivo.
  'scripts/audit-security-config.mjs',
  // Fixtures sintéticos e documentação: valores de exemplo, nunca credencial.
  'scripts/tests/auditSecurityConfig.test.mjs',
  // Cenário que PROVA que o detector do auditor acha JWT: o token é o exemplo
  // canônico do jwt.io (`sub: 1234567890`), string didática, não assinatura válida.
  'scripts/ai-context/cenarios.mjs',
  // PNG de 1×1 em base64 usado como imagem de homologação (data URI), não chave.
  'scripts/training-images-homolog/homolog.mjs',
]);
const SEGREDO_PADROES = [
  [/(?:KEY|SECRET|TOKEN|PASSWORD)\s*(?::\s*[\w.<>[\]| ]+?)?\s*=\s*["'`][0-9a-f]{32,}["'`]/i, 'padrão A-015 (hex longo atribuído a nome de credencial)'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./, 'JWT literal (header.payload.) — inclui service_role'],
  [/\bsb_secret_[A-Za-z0-9_-]{10,}/, 'chave secreta nova do Supabase (sb_secret_)'],
  [/\bsbp_[a-f0-9]{40,}/, 'token pessoal do Supabase (sbp_)'],
  [/["'`][A-Za-z0-9+/]{60,}={0,2}["'`]/, 'base64 longo literal (>=60) — candidato a chave/blob de credencial'],
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, 'chave privada PEM no código'],
];
function* walkSegredo(dir, exts) {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.') || e.name === 'dist') continue;
      yield* walkSegredo(p, exts);
    } else if (exts.test(e.name) && !/\.(test|spec|d)\./.test(e.name)) {
      yield p;
    }
  }
}
const segredoRaizes = [
  [join(ROOT, 'src'), /\.(ts|tsx)$/],
  [join(ROOT, 'scripts'), /\.(mjs|js|ts)$/],
  [join(ROOT, 'e2e'), /\.(ts|tsx|js|mjs)$/],
];
let segredoVarridos = 0;
for (const [raiz, exts] of segredoRaizes) {
  for (const file of walkSegredo(raiz, exts)) {
    const rel = relative(ROOT, file).split(sep).join('/');
    if (SEGREDO_EXCECOES.has(rel)) continue;
    segredoVarridos++;
    const src = readFileSync(file, 'utf8');
    for (const [re, motivo] of SEGREDO_PADROES) {
      if (re.test(src)) fail(`possível segredo hardcoded em ${rel} — ${motivo}`);
    }
  }
}
if (segredoVarridos === 0) fail('nenhum arquivo varrido em src/, scripts/ e e2e/ — o gate de segredo ficou vazio');
sectionClean(`nenhum segredo hardcoded em ${segredoVarridos} arquivos de src/, scripts/ e e2e/`);

// ── Resultado ──────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`\n❌ E-077: ${failures.length} problema(s) de configuração de segurança`);
  process.exit(1);
}
console.log('\n✅ E-077: configuração de segurança aprovada');
