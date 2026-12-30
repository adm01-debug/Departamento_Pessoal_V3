import assert from 'node:assert/strict';
import test from 'node:test';
import { irrestrito, POLICY_EXCEPTIONS } from '../audit-rls-tenant-open.mjs';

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

// --- D1: helpers de tenant por tabela (user_empresa_id / get_user_empresa_ids) ---
// Predicados vivos lidos de pg_policies no schema reconstruido (09/12/2026) e
// identicos ao que a migration 20261203230000 recria para `logs_sistema`.
test('helper de tenant por tabela correlaciona (user_empresa_id)', () => {
  // identico ao WITH CHECK que a migration 20261203230000 recria para
  // logs_sistema.authenticated_insert_logs, e ao qual de cargos.cargos_select
  assert.equal(irrestrito('(empresa_id = public.user_empresa_id())'), false);
  // via tabela-filha: ferias.ferias_select
  assert.equal(
    irrestrito(
      '(colaborador_id IN ( SELECT colaboradores.id FROM public.colaboradores WHERE (colaboradores.empresa_id = public.user_empresa_id())))'
    ),
    false
  );
});

test('helper de tenant por tabela correlaciona (get_user_empresa_ids)', () => {
  assert.equal(
    irrestrito('(empresa_id IN ( SELECT public.get_user_empresa_ids() AS get_user_empresa_ids))'),
    false
  );
  // desligamentos -> homologacoes_rescisao: 2 saltos de FK
  assert.equal(
    irrestrito(
      '(desligamento_id IN ( SELECT desligamentos.id FROM public.desligamentos WHERE (desligamentos.empresa_id IN ( SELECT public.get_user_empresa_ids() AS get_user_empresa_ids))))'
    ),
    false
  );
});

// --- D2: predicado false e policy FECHADA, nao irrestrita ---
test('predicado false nao concede nada, logo nao e irrestrito', () => {
  // auditoria.no_direct_insert (INSERT, WITH CHECK false)
  assert.equal(irrestrito('false'), false);
  assert.equal(irrestrito('(false)'), false);
  assert.equal(irrestrito('((  false  ))'), false);
  assert.equal(irrestrito('FALSE'), false);
});

test('predicado que apenas CONTEM false continua reprovado', () => {
  assert.equal(irrestrito('(COALESCE(is_default, false) = true)'), true);
  assert.equal(irrestrito('((empresa_id IS NOT NULL) AND (false))'), true);
  assert.equal(irrestrito("(falsework = 'x'::text)"), true);
  // e parentese que NAO envolve tudo nao pode ser descascado
  assert.equal(irrestrito('(false) OR (empresa_id IS NOT NULL)'), true);
});

// --- D3: isencao institucional exige justificativa e fica presa ao predicado ---
test('isencoes institucionais estao presas ao cmd e ao predicado medidos', () => {
  const sindicatos = POLICY_EXCEPTIONS.get('sindicatos.Authenticated can read sindicatos');
  assert.ok(sindicatos, 'sindicatos."Authenticated can read sindicatos" sem isencao');
  assert.equal(sindicatos.cmd, 'SELECT');
  assert.equal(sindicatos.predicado, 'true');

  const feriados = POLICY_EXCEPTIONS.get(
    'feriados_brasileiros.authenticated_read_feriados_brasileiros'
  );
  assert.ok(feriados, 'feriados_brasileiros.authenticated_read_feriados_brasileiros sem isencao');
  assert.equal(feriados.cmd, 'SELECT');
  assert.equal(feriados.predicado, 'true');
});

test('nenhuma isencao entra sem justificativa escrita', () => {
  for (const [chave, excecao] of POLICY_EXCEPTIONS) {
    assert.equal(typeof excecao.cmd, 'string', `${chave}: cmd ausente`);
    assert.equal(typeof excecao.predicado, 'string', `${chave}: predicado ausente`);
    assert.ok((excecao.motivo ?? '').length >= 80, `${chave}: justificativa ausente ou curta`);
  }
});

// ---------------------------------------------------------------------------
// Casos 12-14: formas que a revisao adversarial PROVOU burlaveis depois de os
// dois helpers de tenant-por-tabela (`user_empresa_id`, `get_user_empresa_ids`)
// entrarem em CORRELACIONADORES sem o par SEM_CORRELACAO/SO_AUTENTICACAO
// correspondente. Cada uma foi executada num clone: com so a `a4` viva, um
// usuario vinculado apenas a empresa A leu a linha da empresa B.
test('tautologia anula o correlacionador (OR true em qualquer posicao)', () => {
  assert.equal(irrestrito('(true OR (empresa_id = user_empresa_id()))'), true);
  assert.equal(irrestrito('((empresa_id = user_empresa_id()) OR true)'), true);
  assert.equal(irrestrito('(false OR true)'), true);
  assert.equal(irrestrito('(NOT false)'), true);
  assert.equal(irrestrito('COALESCE(false, true)'), true);
  // nao confundir com comparacao a boolean, que nao e tautologia
  assert.equal(irrestrito('((ativo = true) AND (empresa_id = user_empresa_id()))'), false);
  assert.equal(irrestrito('(COALESCE(is_default, false) = true)'), true);
});

test('nome de helper dentro de literal de string nao correlaciona', () => {
  assert.equal(
    irrestrito("((empresa_id IS NOT NULL) OR (descricao = 'user_empresa_id'::text))"),
    true
  );
  // valia para TODOS os correlacionadores, nao so para os dois novos
  assert.equal(irrestrito("(descricao = 'is_admin'::text)"), true);
  assert.equal(irrestrito("(observacao = 'pertence_a_empresa'::text)"), true);
  // o unico correlacionador que depende de literal de string segue valendo
  assert.equal(
    irrestrito("(empresa_id = (((auth.jwt() -> 'app_metadata'::text) ->> 'empresa_id'::text))::uuid)"),
    false
  );
  // e o argumento em string de um correlacionador de verdade nao e afetado
  assert.equal(irrestrito("has_role(auth.uid(), 'admin'::app_role)"), false);
});

test('"existe vinculo?" nao e isolamento de tenant, para os dois helpers novos', () => {
  assert.equal(irrestrito('(user_empresa_id() IS NOT NULL)'), true);
  assert.equal(irrestrito('(public.user_empresa_id() IS NOT NULL)'), true);
  assert.equal(irrestrito('EXISTS (SELECT 1 FROM get_user_empresa_ids())'), true);
  // composto com termo que nao isola: continua irrestrito
  assert.equal(
    irrestrito('((user_empresa_id() IS NOT NULL) AND (empresa_id IS NOT NULL))'),
    true
  );
  // as formas que de fato correlacionam seguem aprovadas
  assert.equal(irrestrito('(empresa_id = user_empresa_id())'), false);
  assert.equal(
    irrestrito('(empresa_id IN ( SELECT get_user_empresa_ids() AS get_user_empresa_ids))'),
    false
  );
});

// Predicado VIVO de `folhas_pagamento.folhas_pagamento_self_read`, na forma
// normalizada por pg_policies. Foi o achado que reprovou todas as PRs abertas
// em 13/12/2026 depois que a 20261214160000 trocou a policy recursiva por este
// helper: o predicado amarra em auth.uid() DENTRO da funcao, e o gate so ve o
// nome dela.
test('helper de folha correlaciona com o solicitante (folha_do_colaborador)', () => {
  assert.equal(irrestrito('public.folha_do_colaborador(id)'), false);
  assert.equal(irrestrito('(public.folha_do_colaborador(id))'), false);
  // o irmao da mesma migration ja era reconhecido e continua sendo
  assert.equal(irrestrito('public.sou_o_colaborador(colaborador_id)'), false);
  // tautologia nao passa a valer so porque o helper aparece na string
  assert.equal(irrestrito('(public.folha_do_colaborador(id)) OR true'), true);
  // nome do helper dentro de literal de string nao correlaciona
  assert.equal(irrestrito("(descricao = 'folha_do_colaborador')"), true);
});

// Predicado VIVO de `comissao_percentual_autorizados.comissao_percentual_autz_select`
// e `comissao_percentual_historico.comissao_percentual_hist_select` depois que
// o lote canonico aplicou a 20261215140000 (17/12/2026). O helper amarra em
// auth.uid() DENTRO da funcao; o gate so ve o nome dela.
test('helper de comissao correlaciona com o solicitante (comissao_pode_ajustar)', () => {
  assert.equal(irrestrito('public.comissao_pode_ajustar(empresa_id)'), false);
  assert.equal(irrestrito('(public.comissao_pode_ajustar(empresa_id))'), false);
  assert.equal(irrestrito('(public.comissao_pode_ajustar(empresa_id)) OR true'), true);
  assert.equal(irrestrito("(descricao = 'comissao_pode_ajustar')"), true);
});
