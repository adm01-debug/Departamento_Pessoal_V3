import assert from 'node:assert/strict';
import test from 'node:test';
import { tratarRun } from './notifica-falha.mjs';

// API falsa: issues abertas em memoria + ponta da main.
function fake(titulos, ponta = 'b'.repeat(40)) {
  const issues = titulos.map((title, i) => ({ number: i + 1, title, state: 'open' }));
  const gh = (method, path, body) => {
    if (path.endsWith('/commits/main')) return { sha: ponta };
    if (method === 'GET' && path.includes('/issues?')) return issues.filter((i) => i.state === 'open');
    if (method === 'GET' && path.includes('/comments')) return [];
    if (method === 'PATCH') {
      issues.find((i) => path.endsWith(`/issues/${i.number}`)).state = body.state;
      return {};
    }
    if (method === 'POST' && path.endsWith('/issues')) {
      const nova = { number: issues.length + 1, title: body.title, state: 'open' };
      issues.push(nova);
      return nova;
    }
    return {};
  };
  return { gh, issues };
}

const env = (over) => ({ WF_NAME: 'CI', WF_SHA: 'a'.repeat(40), WF_URL: 'u', ...over });
const rodar = (gh, over) => tratarRun({ gh, owner: 'o', repo: 'r', env: env(over) });

test('sucesso fecha todas as issues do workflow, inclusive duplicadas, e so dele', async () => {
  const { gh, issues } = fake([
    '[falha-main] CI falhou na main',
    '[falha-main] CI falhou na main',
    '[falha-main] CI foi cancelado na main',
    '[falha-main] CI Lint falhou na main',
  ]);
  const r = await rodar(gh, { WF_CONCLUSION: 'success' });
  assert.equal(r.fechadas, 3);
  assert.deepEqual(issues.map((i) => i.state), ['closed', 'closed', 'closed', 'open']);
});

test('cancelamento de commit superado nao abre issue', async () => {
  const { gh, issues } = fake([]);
  assert.equal((await rodar(gh, { WF_CONCLUSION: 'cancelled' })).acao, 'ignorar');
  assert.equal(issues.length, 0);
});

test('cancelamento na ponta da main continua avisando', async () => {
  const { gh, issues } = fake([], 'a'.repeat(40));
  await rodar(gh, { WF_CONCLUSION: 'cancelled' });
  assert.equal(issues[0].title, '[falha-main] CI foi cancelado na main');
});

test('falha abre issue mesmo em commit antigo', async () => {
  const { gh, issues } = fake([]);
  await rodar(gh, { WF_CONCLUSION: 'failure' });
  assert.equal(issues[0].title, '[falha-main] CI falhou na main');
});
