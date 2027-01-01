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

import { auditarPoliticas as auditarLeast } from '../audit-rls-least-privilege.mjs';

test('least-privilege: RESTRICTIVE sem papel não reprova e não conta', () => {
  const rs = auditarLeast(
    'dependentes\tdependente_arquivado_nao_aparece\tSELECT\tRESTRICTIVE\tauthenticated\t(arquivado_em IS NULL) | \n',
    ''
  );
  assert.equal(rs.violacoes.length, 0);
  assert.equal(rs.inspecionadas, 0);
});

test('least-privilege: PERMISSIVE sem papel continua reprovada', () => {
  const rs = auditarLeast(
    'dependentes\tdependentes_select\tSELECT\tPERMISSIVE\tauthenticated\t(empresa_id = get_user_empresa_id()) | \n',
    'get_user_empresa_id\tSELECT 1\n'
  );
  assert.equal(rs.violacoes.length, 1);
  assert.equal(rs.violacoes[0].policyname, 'dependentes_select');
  assert.equal(rs.inspecionadas, 1);
});
