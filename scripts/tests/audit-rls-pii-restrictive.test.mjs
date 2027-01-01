// O auditor importa o módulo só para testar policyViolation sem banco; o
// main() não roda (guard import.meta.url no rodapé). Mas parseRows usa o
// separador `|` e o teste do tipo de política roda em cima da consulta real.
import assert from 'node:assert/strict';
import test from 'node:test';
import { policyViolation, QUERY, isCorrelated, usesForgeableClaim } from '../audit-rls-pii.mjs';

// Predicado vivo de `dependentes."dependente_arquivado_nao_aparece"` (RESTRICTIVE,
// SELECT, sem empresa_id: a empresa vem de colaboradores). A regra apenas
// SUBTRAI linhas — não há leitura concedida por ela, então cobrar escopo de
// empresa aqui reprovava o build em política correta e sem vazamento.
const DEPENDENTE_ARQUIVADO_NAO_APARECE = '((arquivado_em IS NULL)) | ((arquivado_em IS NULL))';

test('RESTRICTIVE sem escopo de empresa NAO reprova (so subtrai acesso)', () => {
  const v = policyViolation({
    cmd: 'SELECT',
    kind: 'RESTRICTIVE',
    rawExpr: DEPENDENTE_ARQUIVADO_NAO_APARECE,
    expanded: DEPENDENTE_ARQUIVADO_NAO_APARECE,
  });
  assert.equal(v, null, 'restritiva sem escopo deve passar limpa');
});

test('PERMISSIVE sem escopo continua REPROVADA (ela concede acesso)', () => {
  const v = policyViolation({
    cmd: 'SELECT',
    kind: 'PERMISSIVE',
    rawExpr: '(true)',
    expanded: '(true)',
  });
  assert.ok(v, 'permissiva sem escopo precisa reprovar');
  assert.match(v.reason, /não correlaciona/);
});

test('PERMISSIVE com escopo de empresa continua aprovada', () => {
  const v = policyViolation({
    cmd: 'SELECT',
    kind: 'PERMISSIVE',
    rawExpr: 'pertence_a_empresa(empresa_id)',
    expanded: 'pertence_a_empresa(empresa_id)',
  });
  assert.equal(v, null);
});

test('RESTRICTIVE com claim forjavel do JWT continua REPROVADA', () => {
  const expr = "(auth.jwt() ->> 'role' = 'service_role')";
  const v = policyViolation({
    cmd: 'SELECT',
    kind: 'RESTRICTIVE',
    rawExpr: expr,
    expanded: expr,
  });
  assert.ok(v, 'claim forjavel nao pode passar nem em restritiva');
  assert.match(v.reason, /claim livre/);
});

test('kind ausente ou vazio nao vira restritiva por acidente', () => {
  const v = policyViolation({
    cmd: 'SELECT',
    kind: '',
    rawExpr: '(true)',
    expanded: '(true)',
  });
  assert.ok(v, 'sem tipo explicito, permissiva continua reprovada');
});

test('a consulta le o tipo da politica e compara como texto', () => {
  assert.match(QUERY, /p\.permissive/);
  // pg_policies.permissive vem como text ('PERMISSIVE'/'RESTRICTIVE'): CASE WHEN
  // direto sobre ele estoura "argument of CASE/WHEN must be type boolean" no banco.
  assert.match(QUERY, /p\.permissive = 'RESTRICTIVE'/);
  assert.doesNotMatch(QUERY, /CASE WHEN p\.permissive THEN/);
});

test('isCorrelated continua reconhecendo escopo e recusando irrestrito', () => {
  assert.equal(isCorrelated('pertence_a_empresa(empresa_id)'), true);
  assert.equal(isCorrelated('(true)'), false);
});

test('claim forjavel e reconhecida como tal', () => {
  assert.equal(usesForgeableClaim("(auth.jwt() ->> 'role' = 'x')"), true);
  assert.equal(usesForgeableClaim('(auth.uid() IS NOT NULL)'), false);
});
