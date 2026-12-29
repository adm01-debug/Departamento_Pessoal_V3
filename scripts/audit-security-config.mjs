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
// eventos-inbox: recebedor da malha (RB-006), autenticado por HMAC-SHA256 de
// "<x-timestamp>.<corpo>" com PROMO_EVENTOS_WEBHOOK_SECRETS, fail-closed 500
// sem segredo — só grava em evento_inbox, idempotente por evento_id.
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
  'eventos-inbox',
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

// ── 4. Segredo hardcoded (padrão A-015, ampliado na QA-060) ────────────────
section('4. Segredos hardcoded no código-fonte');
// A versão anterior reconhecia só `NOME = "<hex32>"` dentro de supabase/functions —
// foi por isso que o `service_role` versionado no histórico (etapa 059) nunca foi
// barrado: JWT (`eyJ...`), chave nova do Supabase (`sb_secret_`/`sbp_`) e PEM
// passavam limpos, em qualquer pasta.
const PADROES_SEGREDO = [
  ['JWT', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\./],
  ['chave Supabase (sb_secret_/sb_publishable_/sbp_)', /\bsb(?:p|_secret|_publishable)_[A-Za-z0-9_-]{16,}/],
  [
    'atribuição KEY/SECRET/TOKEN/PASSWORD com hex longo',
    /(?:KEY|SECRET|TOKEN|PASSWORD)\s*(?::\s*[\w.<>[\]| ]+?)?\s*=\s*["'`][0-9a-f]{32,}["'`]/i,
  ],
  ['cabeçalho PEM de chave privada', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
];
// Fixtures sintéticos já auditados (JWT expirado ou com assinatura falsa, chave
// publishable fictícia). Qualquer arquivo novo cai na varredura.
const SEGREDO_SINTETICO_PERMITIDO = new Set([
  'e2e/public/api-auth-errors.spec.ts', // JWT expirado montado no próprio teste
  'scripts/ai-context/cenarios.mjs', // cenário do detector de segredos
  'scripts/supabase_snapshot/test_snapshot.py', // fixture de snapshot (assinatura falsa)
  'scripts/maintenance/config.example.json', // exemplo com publishable fictícia
  'scripts/maintenance/maintenance.unit.mjs', // teste do config.example
  'supabase/functions/_shared/sentry-mascara.test.ts', // JWT inventado: prova que a mascara o remove
]);
const RAIZES_DE_CODIGO = ['supabase/functions', 'src', 'scripts', 'e2e'];
const EXT_SEGREDO = /\.(?:ts|tsx|js|jsx|mjs|cjs|json|sh|py|yml|yaml)$/;
let arquivosVarridos = 0;
for (const raiz of RAIZES_DE_CODIGO) {
  const base = join(ROOT, raiz);
  if (!existsSync(base)) continue;
  for (const file of walkArquivos(base, EXT_SEGREDO)) {
    const rel = relative(ROOT, file).split(sep).join('/');
    if (SEGREDO_SINTETICO_PERMITIDO.has(rel)) continue;
    arquivosVarridos++;
    const src = readFileSync(file, 'utf8');
    for (const [nome, re] of PADROES_SEGREDO) {
      if (re.test(src)) fail(`possível segredo hardcoded (${nome}) em ${rel}`);
    }
  }
}
sectionClean(`nenhum segredo hardcoded em ${arquivosVarridos} arquivo(s) de código`);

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
// Varredura por extensão arbitrária (seção 4): inclui os próprios testes, porque
// fixture de teste também é lugar onde segredo real já vazou.
function* walkArquivos(dir, filtro) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      yield* walkArquivos(p, filtro);
    } else if (filtro.test(e.name)) {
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

// ── 8. Bypass de MFA do E2E não sobrevive a build de produção (QA 058) ─────
// A variável `VITE_E2E_BYPASS_MFA` desliga o segundo fator de TODOS os usuários,
// inclusive nas rotas de admin. `src/lib/e2eBypassMfa.ts` já a torna inócua em
// `vite build` (exige `import.meta.env.DEV`), mas um build marcado como dev e
// publicado à mão continuaria passando. O gate fecha as três portas medíiveis
// sem deploy: leitura crua da variável fora do helper, variável no ambiente do
// build de produção do `deploy.yml`, e helper sem a guarda de `DEV`.
section('8. Bypass de MFA do E2E (QA 058)');
const MFA_HELPER = 'src/lib/e2eBypassMfa.ts';
const MFA_BYPASS_VAR = 'VITE_E2E_BYPASS_MFA';
// Só leitura de ambiente conta: comentário que cita a variável (a doc do
// MfaGate/AdminRoute) não é porta de entrada.
const MFA_LEITURA_RE =
  /(?:import\.meta\.env|process\.env)\s*(?:\.\s*VITE_E2E_BYPASS_MFA\b|\[\s*['"]VITE_E2E_BYPASS_MFA['"]\s*\])/;
let mfaLeitores = 0;
for (const file of walkTs(join(ROOT, 'src'))) {
  const rel = relative(ROOT, file).split(sep).join('/');
  if (!MFA_LEITURA_RE.test(readFileSync(file, 'utf8'))) continue;
  mfaLeitores++;
  if (rel !== MFA_HELPER) {
    fail(`${rel} lê ${MFA_BYPASS_VAR} direto — o bypass só pode ser lido por ${MFA_HELPER}`);
  }
}
const mfaHelperPath = join(ROOT, MFA_HELPER);
if (!existsSync(mfaHelperPath)) {
  fail(`${MFA_HELPER} não existe — o bypass de MFA do E2E ficaria sem guarda de ambiente`);
} else {
  const helperSrc = readFileSync(mfaHelperPath, 'utf8');
  if (!/import\.meta\.env\.DEV\s*===?\s*true/.test(helperSrc)) {
    fail(`${MFA_HELPER} não exige import.meta.env.DEV — o bypass valeria em build de produção`);
  }
}
const deployPath = join(ROOT, '.github/workflows/deploy.yml');
if (existsSync(deployPath)) {
  const deploySemComentarios = readFileSync(deployPath, 'utf8')
    .split(/\r?\n/)
    .filter((linha) => !linha.trim().startsWith('#'))
    .join('\n');
  if (deploySemComentarios.includes(MFA_BYPASS_VAR)) {
    fail(`.github/workflows/deploy.yml define ${MFA_BYPASS_VAR} no build de produção — um build publicado sem MFA`);
  }
}
// No momento do build de produção o próprio processo do gate enxerga o
// ambiente (é assim que a Vercel injeta o painel). Se a variável veio junto,
// reprova: a guarda de DEV no helper desliga o bypass, mas o build marcado
// como desenvolvimento publicado à mão continuaria passando.
const mfaNoAmbiente = (process.env[MFA_BYPASS_VAR] ?? '').trim();
const ambienteDeProducao = process.env.VERCEL_ENV === 'production' || process.env.NODE_ENV === 'production';
if (mfaNoAmbiente !== '' && ambienteDeProducao) {
  fail(
    `${MFA_BYPASS_VAR} está definida no ambiente de produção (VERCEL_ENV/NODE_ENV=production) — remova do painel de deploy`
  );
}
sectionClean(
  `bypass de MFA só em desenvolvimento (${mfaLeitores} leitor(es), helper com guarda de DEV, deploy.yml limpo)`
);

// ── Resultado ──────────────────────────────────────────────────────────────
if (failures.length) {
  console.error(`\n❌ E-077: ${failures.length} problema(s) de configuração de segurança`);
  process.exit(1);
}
console.log('\n✅ E-077: configuração de segurança aprovada');
