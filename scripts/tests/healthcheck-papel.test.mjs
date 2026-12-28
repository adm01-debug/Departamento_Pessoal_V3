import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

// Roda o healthcheck.sh de verdade contra um backend de mentira.
const SCRIPT = resolve(import.meta.dirname, '../healthcheck.sh');
const EMPRESA = '11111111-1111-4111-8111-111111111111';
const TOKEN = 'token-que-nao-pode-aparecer';

async function rodar({
  relatorio = 403,
  cache = 403,
  limpeza = 410,
  login = 200,
  empresas = [{ empresa_id: EMPRESA }],
} = {}) {
  const recebidos = [];
  const servidor = createServer(async (req, res) => {
    let corpo = '';
    for await (const parte of req) corpo += parte;
    const responder = (status, dado) => res.writeHead(status).end(JSON.stringify(dado));
    const caminho = req.url.split('?')[0];
    if (caminho === '/auth/v1/token') return responder(login, { access_token: TOKEN, token_type: 'bearer' });
    if (caminho === '/rest/v1/user_empresas') return responder(200, empresas);
    const funcao = caminho.replace('/functions/v1/', '');
    if (!['relatorio', 'cache', 'limpeza'].includes(funcao)) return responder(200, {});
    recebidos.push({
      funcao,
      corpo: JSON.parse(corpo),
      autorizacao: req.headers.authorization,
      origem: req.headers.origin,
    });
    const respostas = { relatorio, cache, limpeza }[funcao];
    // Lista = uma resposta por tentativa; a última se repete.
    const status = [respostas].flat();
    const tentativa = recebidos.filter((r) => r.funcao === funcao).length - 1;
    return responder(status[Math.min(tentativa, status.length - 1)], {
      data: [{ dado: 'conteudo-que-nao-pode-aparecer' }],
    });
  });
  await new Promise((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const filho = spawn('bash', [SCRIPT], {
    env: {
      PATH: process.env.PATH,
      SUPABASE_URL: `http://127.0.0.1:${servidor.address().port}`,
      SUPABASE_PUBLISHABLE_KEY: 'publica',
      E2E_NON_ADMIN_EMAIL: 'comum@teste.invalid',
      E2E_NON_ADMIN_PASSWORD: 'senha-de-teste',
      REQUIRE_LOGIN: '1',
      PAPEL_TENTATIVAS: '3',
      PAPEL_ESPERA: '0',
    },
  });
  let saida = '';
  filho.stdout.on('data', (d) => (saida += d));
  filho.stderr.on('data', (d) => (saida += d));
  await new Promise((fim) => filho.on('close', fim));
  servidor.close();
  return { saida, recebidos, papel: saida.split('\n').filter((l) => l.includes('papel (')) };
}

test('usuário comum recusado pelo relatório e limpeza desligada: aprova', async () => {
  const { papel, recebidos } = await rodar();
  assert.deepEqual(papel, [
    '✅ papel (usuário comum) em relatorio → HTTP 403',
    '✅ papel (usuário comum) em cache → HTTP 403',
    '✅ papel (usuário comum) em limpeza → HTTP 410',
  ]);
  assert.equal(recebidos[0].corpo.empresaId, EMPRESA, 'tem de pedir a empresa do próprio usuário');
  assert.equal(recebidos[0].autorizacao, `Bearer ${TOKEN}`);
  assert.equal(recebidos[0].origem, 'https://departamento-pessoal-v3.vercel.app');
});

test('função que atende o usuário comum reprova, sem mostrar resposta nem token', async () => {
  const { papel, saida } = await rodar({ relatorio: 200, cache: 200, limpeza: 200 });
  assert.equal(papel.filter((l) => l.startsWith('❌')).length, 3);
  assert.doesNotMatch(saida, /nao-pode-aparecer|senha-de-teste/);
});

test('sem empresa para conferir, não se declara aprovado', async () => {
  const { papel } = await rodar({ empresas: [] });
  assert.match(papel.join('\n'), /^❌.*nada foi conferido$/);
});

test('login recusado é a única falha: o papel nem é conferido', async () => {
  const { papel, saida } = await rodar({ login: 400 });
  assert.deepEqual(papel, []);
  assert.match(saida, /❌ login \(E2E não-admin\) → HTTP 400/);
});

test('função ainda na versão anterior logo após o merge: espera e aprova quando a nova chega', async () => {
  const { papel, recebidos } = await rodar({ cache: [200, 200, 403] });
  assert.ok(papel.includes('✅ papel (usuário comum) em cache → HTTP 403'));
  assert.equal(recebidos.filter((r) => r.funcao === 'cache').length, 3);
});
