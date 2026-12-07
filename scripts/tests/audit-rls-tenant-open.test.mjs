import assert from 'node:assert/strict';
import test from 'node:test';
import { irrestrito } from '../audit-rls-tenant-open.mjs';

// Predicado vivo de `logs_sistema.authenticated_insert_logs` (migration
// 20260803000000), na forma normalizada pelo Postgres em pg_policies.
const LOGS_SISTEMA_INSERT =
  "((empresa_id = (((current_setting('request.jwt.claims'::text, true))::jsonb -> 'app_metadata'::text) ->> 'empresa_id'::text))::uuid OR (empresa_id IS NULL))";

test('claim app_metadata.empresa_id correlaciona com o solicitante', () => {
  assert.equal(irrestrito(LOGS_SISTEMA_INSERT), false);
});

test('forma literal do template JWT tambem correla', () => {
  assert.equal(irrestrito("(empresa_id = ('app_metadata' ->> 'empresa_id')::uuid)"), false);
});

test('claim user_metadata continua reprovada (editavel pelo usuario)', () => {
  const forjavel =
    "((empresa_id = (((current_setting('request.jwt.claims'::text, true))::jsonb -> 'user_metadata'::text) ->> 'empresa_id'::text))::uuid)";
  assert.equal(irrestrito(forjavel), true);
});

test('predicados que nao isolam continuam reprovados', () => {
  assert.equal(irrestrito('true'), true);
  assert.equal(irrestrito('(empresa_id IS NOT NULL)'), true);
  assert.equal(irrestrito('(auth.uid() IS NOT NULL)'), true);
  assert.equal(irrestrito("(auth.role() = 'authenticated'::text)"), true);
  assert.equal(irrestrito(''), true);
  assert.equal(irrestrito(null), true);
});

test('helpers canonicos continuam reconhecidos', () => {
  assert.equal(irrestrito('pertence_a_empresa(empresa_id)'), false);
  assert.equal(irrestrito('(get_auth_empresa_id() = empresa_id)'), false);
  assert.equal(irrestrito('rls_tenant_or_admin(empresa_id)'), false);
});
