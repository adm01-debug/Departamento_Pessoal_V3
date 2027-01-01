import assert from 'node:assert/strict';
import test from 'node:test';
import { auditarPoliticas } from '../audit-rls-pii.mjs';

// Saida de pg_policies (6 colunas: tabela, politica, cmd, permissive, roles, predicado).
// Valores vivos de producao (12/2026): dependentes tem politica RESTRICTIVE
// "dependente_arquivado_nao_aparece" com USING (arquivado_em IS NULL), sem
// correlacao de tenant — ela so restringe e nunca concede acesso.
const RESTRICTIVE_NAO_CORRELACIONADA =
  'dependentes\tdependente_arquivado_nao_aparece\tALL\tRESTRICTIVE\tpublic\t(arquivado_em IS NULL) | ';
const PERMISSIVE_CORRELACIONADA =
  'dependentes\tdependentes_select\tSELECT\tPERMISSIVE\tauthenticated\t(auth.uid() = user_id) | ';
const PERMISSIVE_NAO_CORRELACIONADA =
  'colaboradores\tcolaboradores_select\tSELECT\tPERMISSIVE\tauthenticated\ttrue | ';
const PERMISSIVE_CLAIM_FORJAVEL =
  "colaboradores\tcolaboradores_claim\tSELECT\tPERMISSIVE\tauthenticated\t(empresa_id = (auth.jwt() ->> 'empresa_id')::uuid) | ";

test('politica RESTRICTIVE sem correlacao de tenant nao reprova', () => {
  // com uma PERMISSIVE correlacionada no banco, a RESTRICTIVE nao vira violacao
  const r = auditarPoliticas(RESTRICTIVE_NAO_CORRELACIONADA + '\n' + PERMISSIVE_CORRELACIONADA + '\n', '');
  assert.equal(r.ok, true);
  assert.deepEqual(r.violations, []);
  assert.equal(r.inspected, 1);
  assert.equal(r.warnings.length, 0);
});

test('politica PERMISSIVE sem correlacao continua reprovando', () => {
  const r = auditarPoliticas(PERMISSIVE_NAO_CORRELACIONADA + '\n', '');
  assert.equal(r.ok, false);
  assert.equal(r.violations.length, 1);
  assert.match(r.violations[0].reason, /nao correlaciona|não correlaciona/);
});

test('politica PERMISSIVE correlacionada passa', () => {
  const r = auditarPoliticas(PERMISSIVE_CORRELACIONADA + '\n', '');
  assert.equal(r.ok, true);
  assert.equal(r.inspected, 1);
  assert.deepEqual(r.violations, []);
});

test('claim forjavel em politica PERMISSIVE continua reprovando', () => {
  const r = auditarPoliticas(PERMISSIVE_CLAIM_FORJAVEL + '\n', '');
  assert.equal(r.ok, false);
  assert.equal(r.violations.length, 1);
  assert.match(r.violations[0].reason, /claim livre/);
});

test('banco sem nenhuma politica PERMISSIVE auditavel reprova (falso verde bloqueado)', () => {
  const r = auditarPoliticas(RESTRICTIVE_NAO_CORRELACIONADA + '\n', '');
  assert.equal(r.inspected, 0);
  // ok=false quando inspected===0 e mantido no retorno: main() converte em exit 1
  const semAlvo = auditarPoliticas('', '');
  assert.equal(semAlvo.ok, false);
  assert.equal(semAlvo.inspected, 0);
});
