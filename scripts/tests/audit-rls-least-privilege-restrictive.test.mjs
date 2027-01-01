// Gate de menor privilégio: política RESTRICTIVE só subtrai acesso (AND) e
// nunca libera leitura/escrita, então não pode ser reprovada por "liberada a
// qualquer autenticado do tenant". PERMISSIVE sem papel continua reprovada.
// Regressão real: `dependentes."dependente_arquivado_nao_aparece"` (SELECT,
// RESTRICTIVE, `arquivado_em IS NULL`) derrubou o job db-integrity-live.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { policyViolationLeastPrivilege } from '../audit-rls-least-privilege.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const fonte = readFileSync(join(raiz, 'scripts', 'audit-rls-least-privilege.mjs'), 'utf8');

test('RESTRICTIVE sem papel passa (só subtrai acesso)', () => {
  assert.equal(
    policyViolationLeastPrivilege({
      tablename: 'dependentes',
      cmd: 'SELECT',
      kind: 'RESTRICTIVE',
      rawExpr: '(arquivado_em IS NULL)',
    }),
    null
  );
});

test('RESTRICTIVE de escrita também passa (não concede nada)', () => {
  assert.equal(
    policyViolationLeastPrivilege({
      tablename: 'folhas_pagamento',
      cmd: 'ALL',
      kind: 'RESTRICTIVE',
      rawExpr: '(empresa_id = 1)',
    }),
    null
  );
});

test('PERMISSIVE sem papel continua reprovada na leitura', () => {
  const motivo = policyViolationLeastPrivilege({
    tablename: 'folhas_pagamento',
    cmd: 'SELECT',
    kind: 'PERMISSIVE',
    rawExpr: '(empresa_id IN (SELECT get_user_empresas(auth.uid())))',
  });
  assert.match(String(motivo), /leitura liberada a qualquer autenticado do tenant/);
});

test('PERMISSIVE sem papel continua reprovada na escrita', () => {
  const motivo = policyViolationLeastPrivilege({
    tablename: 'dependentes',
    cmd: 'UPDATE',
    kind: 'PERMISSIVE',
    rawExpr: '(empresa_id = get_user_empresa_id())',
  });
  assert.match(String(motivo), /escrita liberada a qualquer autenticado do tenant/);
});

test('PERMISSIVE com papel legítimo passa', () => {
  assert.equal(
    policyViolationLeastPrivilege({
      tablename: 'folhas_pagamento',
      cmd: 'SELECT',
      kind: 'PERMISSIVE',
      rawExpr: '(empresa_id = get_user_empresa_id() AND pode_gerir_rh())',
      bodies: [['pode_gerir_rh', 'SELECT public.has_role(auth.uid(), \'rh\')']],
    }),
    null
  );
});

test('kind vazio ou desconhecido não vira restritiva por acidente', () => {
  assert.notEqual(
    policyViolationLeastPrivilege({
      tablename: 'folhas_pagamento',
      cmd: 'SELECT',
      kind: '',
      rawExpr: '(empresa_id = get_user_empresa_id())',
    }),
    null
  );
});

test('consulta distingue tipo de política e ignora RESTRICTIVE no laço', () => {
  assert.match(fonte, /\bp\.permissive\b/);
  assert.match(fonte, /permiss(?:ive|ive) === 'RESTRICTIVE'/);
  assert.match(fonte, /parseRows\(policyOutput,\s*6\)/);
  // Não pode ler pg_policies.permissive como boolean.
  assert.doesNotMatch(fonte, /CASE\s+WHEN\s+p\.permissive\s+THEN/i);
});
