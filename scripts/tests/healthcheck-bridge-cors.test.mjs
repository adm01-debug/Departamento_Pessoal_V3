import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// W97: o apagão de CORS da bridge (Origin do app recebendo 403) só foi
// descoberto pelo console do navegador do usuário. Estes testes travam o
// contrato que impede a recaída: preflight com o Origin real do app rodando
// de 6 em 6 horas (healthcheck) e depois de cada deploy de produção.
const ROOT = resolve(import.meta.dirname, '../..');
const ler = (p) => readFileSync(resolve(ROOT, p), 'utf-8');
const healthcheck = ler('scripts/healthcheck.sh');

const bloco = (() => {
  const inicio = healthcheck.indexOf('check_bridge_cors() {');
  assert.notEqual(inicio, -1, 'scripts/healthcheck.sh deve definir check_bridge_cors()');
  return healthcheck.slice(inicio, inicio + 4000);
})();

test('check_bridge_cors envia o Origin do app no preflight da bridge', () => {
  assert.match(bloco, /-X OPTIONS/);
  assert.match(bloco, /-H "Origin: \$app_origin"/);
  assert.match(bloco, /functions\/v1\/external-db-bridge/);
});

test('preflight reprovado é fatal por padrão', () => {
  assert.match(bloco, /REQUIRE_BRIDGE_CORS" = "1"[\s\S]*FAILURES=\$\(\(FAILURES \+ 1\)\)/);
  assert.match(
    healthcheck,
    /^REQUIRE_BRIDGE_CORS="\$\{REQUIRE_BRIDGE_CORS:-1\}"/m,
    'REQUIRE_BRIDGE_CORS deve ser ligado por padrão',
  );
});

test('origem estrangeira precisa continuar recebendo 403 (fail-closed)', () => {
  assert.match(bloco, /origem-nao-autorizada\.invalid/);
  assert.match(bloco, /foreign_code" = "403"/);
});

test('check_bridge_cors é chamado no bloco de backend', () => {
  assert.match(healthcheck, /check_bridge_cors "\$SUPABASE_URL"/);
});

for (const wf of ['healthcheck.yml', 'post-deploy-smoke.yml']) {
  test(`${wf} passa SUPABASE_PUBLISHABLE_KEY para o preflight autenticado`, () => {
    const yml = ler(`.github/workflows/${wf}`);
    assert.match(yml, /SUPABASE_PUBLISHABLE_KEY:/, `${wf} precisa exportar a chave publicável`);
    assert.match(yml, /scripts\/healthcheck\.sh/);
  });
}
test('origem declarada recebendo 403 é falha; origem não declarada é só aviso', () => {
  assert.match(bloco, /BRIDGE_CORS_ORIGINS/);
  assert.match(bloco, /declarada" = "0"/);
  assert.match(
    healthcheck,
    /^BRIDGE_CORS_ORIGINS="\$\{BRIDGE_CORS_ORIGINS:-https:\/\/departamento-pessoal-v3\.vercel\.app\}"/m,
    'allowlist do canário começa pela origem canônica de produção',
  );
});