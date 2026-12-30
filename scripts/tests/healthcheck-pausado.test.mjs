import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Roda o healthcheck.sh de verdade contra um site e um backend de mentira.
const SCRIPT = resolve(import.meta.dirname, '../healthcheck.sh');

async function rodar({ site, backend = 200 }) {
  const servidor = createServer((req, res) => {
    if (req.url === '/') return res.writeHead(site.status, site.cabecalhos ?? {}).end('<html></html>');
    if (req.url === '/functions/v1/external-db-bridge' && req.method === 'GET') return res.writeHead(405).end();
    return res.writeHead(backend).end('{}');
  });
  await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const saidaDoPasso = join(mkdtempSync(join(tmpdir(), 'hc-')), 'saida');
  const filho = spawn('bash', [SCRIPT], {
    env: {
      PATH: process.env.PATH,
      APP_URL: base,
      SUPABASE_URL: base,
      SUPABASE_PUBLISHABLE_KEY: 'publica',
      REQUIRE_BRIDGE_CORS: '0',
      GITHUB_OUTPUT: saidaDoPasso,
    },
  });
  let saida = '';
  filho.stdout.on('data', (d) => (saida += d));
  filho.stderr.on('data', (d) => (saida += d));
  const codigo = await new Promise((fim) => filho.on('close', fim));
  servidor.close();
  let passo = '';
  try {
    passo = readFileSync(saidaDoPasso, 'utf8');
  } catch {
    // nada foi escrito
  }
  return { saida, codigo, passo };
}

const PAUSADO = { status: 503, cabecalhos: { 'x-vercel-error': 'DEPLOYMENT_PAUSED' } };

test('site pausado: avisa, confere o resto e aprova', async () => {
  const { saida, codigo, passo } = await rodar({ site: PAUSADO });
  assert.match(saida, /::warning::web app → SITE PAUSADO na Vercel/);
  assert.match(saida, /✅ edge healthcheck → HTTP 200/);
  assert.equal(passo, 'site_pausado=1\n');
  assert.equal(codigo, 0);
});

test('site pausado não esconde falha do banco ou das funções', async () => {
  const { saida, codigo } = await rodar({ site: PAUSADO, backend: 500 });
  assert.match(saida, /❌ edge healthcheck → HTTP 500/);
  assert.equal(codigo, 1);
});

for (const [caso, site] of [
  ['503 sem a marca da pausa', { status: 503 }],
  ['503 com outro erro da Vercel', { status: 503, cabecalhos: { 'x-vercel-error': 'FUNCTION_THROTTLED' } }],
  ['500', { status: 500 }],
  ['404', { status: 404, cabecalhos: { 'x-vercel-error': 'DEPLOYMENT_NOT_FOUND' } }],
  ['marca da pausa com outro código', { status: 500, cabecalhos: { 'x-vercel-error': 'DEPLOYMENT_PAUSED' } }],
]) {
  test(`só a pausa é aceita, não outra falha: ${caso}`, async () => {
    const { saida, codigo, passo } = await rodar({ site });
    assert.equal(passo, '');
    assert.match(saida, new RegExp(`❌ web app → HTTP ${site.status}`));
    assert.equal(codigo, 1);
  });
}

test('site de volta: confere normalmente', async () => {
  const { saida, passo } = await rodar({ site: { status: 200 } });
  assert.match(saida, /✅ web app → HTTP 200/);
  assert.equal(passo, '');
});
