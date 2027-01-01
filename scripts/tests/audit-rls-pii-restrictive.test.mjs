import assert from 'node:assert/strict';
import test from 'node:test';

import { auditarPoliticas } from '../audit-rls-pii.mjs';

const linha = (...cols) => cols.join('\t');

test('RESTRICTIVE sem escopo de tenant não reprova: só tira acesso', () => {
  const out = [
    linha(
      'dependentes',
      'dependente_arquivado_nao_aparece',
      'SELECT',
      'RESTRICTIVE',
      'authenticated',
      'arquivado_em IS NULL | '
    ),
  ].join('\n');
  const r = auditarPoliticas(out, []);
  assert.equal(r.violations.length, 0);
  assert.equal(r.inspected, 0);
});

test('PERMISSIVE sem escopo continua reprovada', () => {
  const out = [linha('dependentes', 'dependentes_le', 'SELECT', 'PERMISSIVE', 'authenticated', 'true | ')].join('\n');
  const r = auditarPoliticas(out, []);
  assert.equal(r.violations.length, 1);
  assert.equal(r.violations[0].policyname, 'dependentes_le');
  assert.equal(r.inspected, 1);
});

test('PERMISSIVE correlacionada passa; RESTRICTIVE não é contada', () => {
  const out = [
    linha('dependentes', 'dependentes_le', 'SELECT', 'PERMISSIVE', 'authenticated', 'auth.uid() = user_id | '),
    linha(
      'dependentes',
      'dependente_arquivado_nao_aparece',
      'SELECT',
      'RESTRICTIVE',
      'authenticated',
      'arquivado_em IS NULL | '
    ),
  ].join('\n');
  const r = auditarPoliticas(out, []);
  assert.equal(r.violations.length, 0);
  assert.equal(r.inspected, 1);
});
