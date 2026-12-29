-- Provas da 20261227181000 e da 20261227182000, com dados ficticios da ensaio-semente.sql. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
-- roda o comando e desfaz: true se mudou alguma linha, false se a regra recusou
CREATE FUNCTION pg_temp.grava(_sql text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE n integer; BEGIN
  BEGIN EXECUTE _sql; GET DIAGNOSTICS n = ROW_COUNT; RAISE EXCEPTION USING ERRCODE = 'P0098', MESSAGE = n::text;
  EXCEPTION WHEN SQLSTATE 'P0098' THEN RETURN SQLERRM::integer > 0;
    WHEN insufficient_privilege OR invalid_parameter_value THEN RETURN false;
    WHEN raise_exception THEN IF SQLERRM LIKE 'Despesa não encontrada ou não pode ser%' THEN RETURN false; END IF; RAISE; END;
END $$;
CREATE FUNCTION pg_temp.confere(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
-- comandos sobre a linha de uma pessoa
CREATE FUNCTION pg_temp.apaga(t text, i text) RETURNS text LANGUAGE sql AS $$ SELECT format('DELETE FROM %I WHERE id = %L', t, pg_temp.u(i)) $$;
CREATE FUNCTION pg_temp.banco(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE banco_horas SET horas = ''9 hours'' WHERE id = %L', pg_temp.u('91' || p)) $$;
CREATE FUNCTION pg_temp.banco_novo(p text, e text) RETURNS text LANGUAGE sql AS $$ SELECT format('INSERT INTO banco_horas(empresa_id, colaborador_id, data, tipo, horas) VALUES (%s, %L, current_date, ''credito'', ''2 hours'')', CASE WHEN e IS NULL THEN 'NULL' ELSE quote_literal(pg_temp.u(e)) END, pg_temp.u(p)) $$;
CREATE FUNCTION pg_temp.despesa(p text, s text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE despesas SET status = %L, valor = 20 WHERE id = %L', s, pg_temp.u('92' || p)) $$;
CREATE FUNCTION pg_temp.aprova(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('SELECT aprovar_despesa(%L)', pg_temp.u('92' || p)) $$;
CREATE FUNCTION pg_temp.extra_porta(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('SELECT decidir_pedido_da_equipe(''hora_extra'', %L, true)', pg_temp.u('94' || p)) $$;
CREATE FUNCTION pg_temp.extra(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE solicitacoes_hora_extra SET status = ''aprovada'' WHERE id = %L', pg_temp.u('94' || p)) $$;

SET LOCAL session_replication_role = replica;
INSERT INTO banco_horas(id, empresa_id, colaborador_id, data, tipo, horas) SELECT pg_temp.u('91' || p), pg_temp.u('a1'), pg_temp.u(p), current_date, 'credito', '1 hour' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
INSERT INTO despesas(id, empresa_id, colaborador_id, categoria, descricao, valor, data_despesa, status) SELECT pg_temp.u('92' || p), pg_temp.u('a1'), pg_temp.u(p), 'outros', 'x', 10, current_date, 'pendente' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
INSERT INTO solicitacoes_hora_extra(id, empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) SELECT pg_temp.u('94' || p), pg_temp.u('a1'), pg_temp.u(p), current_date, 2, 'x', 'pendente' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
-- cadastros: o RH com login ligado; um RH e um gestor sem ligacao, cujo e-mail e o do proprio cadastro; o gestor tambem na empresa B
INSERT INTO auth.users(id, email) VALUES (pg_temp.u('6'), 'rh2@teste.invalid'), (pg_temp.u('7'), 'gestor2@teste.invalid');
INSERT INTO user_roles(user_id, role) VALUES (pg_temp.u('6'), 'rh'), (pg_temp.u('7'), 'gestor');
INSERT INTO user_empresas(user_id, empresa_id) VALUES (pg_temp.u('6'), pg_temp.u('a1')), (pg_temp.u('7'), pg_temp.u('a1')), (pg_temp.u('3'), pg_temp.u('b1'));
INSERT INTO colaboradores(id, empresa_id, user_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base, status, email)
SELECT pg_temp.u(i), pg_temp.u(e), CASE WHEN l IS NOT NULL THEN pg_temp.u(l) END, n, c, 'Mae', '2020-01-01', 'Analista', 'RH', 1, 'ativo', m
  FROM (VALUES ('c2', 'a1', '2', 'RH Ficticio', '77777777777', 'rh@teste.invalid'), ('c6', 'a1', NULL, 'RH Sem Ligacao', '88888888888', 'rh2@teste.invalid'),
               ('c7', 'a1', NULL, 'Gestor Sem Ligacao', '99999999999', 'gestor2@teste.invalid'), ('b3', 'b1', NULL, 'Gestor Ficticio', '111.111.111-11', NULL)) x(i, e, l, n, c, m);
INSERT INTO banco_horas(id, empresa_id, colaborador_id, data, tipo, horas) SELECT pg_temp.u('91' || p), pg_temp.u(e), pg_temp.u(p), current_date, 'credito', '1 hour' FROM (VALUES ('c2', 'a1'), ('c6', 'a1'), ('c7', 'a1'), ('b3', 'b1')) x(p, e);
INSERT INTO despesas(id, empresa_id, colaborador_id, categoria, descricao, valor, data_despesa, status) SELECT pg_temp.u('92' || p), pg_temp.u('a1'), pg_temp.u(p), 'outros', 'x', 10, current_date, 'pendente' FROM unnest(ARRAY['c2', 'c6', 'c7']) p;
INSERT INTO solicitacoes_hora_extra(id, empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) SELECT pg_temp.u('94' || p), pg_temp.u('a1'), pg_temp.u(p), current_date, 2, 'x', 'pendente' FROM unnest(ARRAY['c2', 'c6', 'c7']) p;
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.confere(pg_temp.grava(format('UPDATE despesas SET comprovante_url = ''a.pdf'' WHERE id = %L', pg_temp.u('92c4'))) AND NOT pg_temp.grava(pg_temp.despesa('c4', 'aprovado')), 'junta o comprovante da propria despesa e nao aprova');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.banco('c9')) OR pg_temp.grava(pg_temp.banco_novo('c9', 'a1')) OR pg_temp.grava(pg_temp.apaga('banco_horas', '91c9'))), 'banco de horas: e do RH, nem pela equipe ele lanca');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.banco('c3')) OR pg_temp.grava(pg_temp.banco_novo('c3', 'a1')) OR pg_temp.grava(pg_temp.banco_novo('c3', NULL)) OR pg_temp.grava(pg_temp.apaga('banco_horas', '91c3'))), 'banco de horas: nao lanca para si');
SELECT pg_temp.confere(NOT pg_temp.grava(format('UPDATE banco_horas SET colaborador_id = %L WHERE id = %L', pg_temp.u('c3'), pg_temp.u('91c9'))), 'banco de horas: nao passa a linha de outro para si');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.extra_porta('c9')) AND NOT pg_temp.grava(pg_temp.extra_porta('c3')) AND NOT (pg_temp.grava(pg_temp.extra('c9')) OR pg_temp.grava(pg_temp.extra('c3'))), 'hora extra: decide pela equipe na porta, nao pela propria nem direto na tabela');
SELECT pg_temp.confere(pg_temp.grava(format('INSERT INTO solicitacoes_hora_extra(empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) VALUES (%L, %L, current_date, 2, ''x'', ''pendente'')', pg_temp.u('a1'), pg_temp.u('c3')))
  AND NOT pg_temp.grava(format('INSERT INTO solicitacoes_hora_extra(empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) VALUES (%L, %L, current_date, 2, ''x'', ''aprovada'')', pg_temp.u('a1'), pg_temp.u('c3'))), 'hora extra: pede para si, sempre pendente');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.aprova('c9')) AND NOT pg_temp.grava(pg_temp.aprova('c3')), 'despesa: aprova a de outro, nao a propria');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.despesa('c9', 'aprovado')) OR pg_temp.grava(pg_temp.despesa('c9', 'rejeitado')) OR pg_temp.grava(pg_temp.despesa('c9', 'pago')) OR pg_temp.grava(pg_temp.despesa('c9', 'integrado_folha'))), 'despesa: direto na tabela nao decide, nao paga e nao integra');
SELECT pg_temp.confere(NOT (pg_temp.grava(format('UPDATE despesas SET aprovado_por = %L WHERE id = %L', pg_temp.u('1'), pg_temp.u('92c9'))) OR pg_temp.grava(format('UPDATE despesas SET integrado_folha_em = now() WHERE id = %L', pg_temp.u('92c9')))), 'despesa: nao escreve quem aprovou nem a integracao');
SELECT pg_temp.confere(NOT (pg_temp.grava(format('UPDATE despesas SET colaborador_id = %L WHERE id = %L', pg_temp.u('c4'), pg_temp.u('92c9'))) OR pg_temp.grava(format('UPDATE solicitacoes_hora_extra SET colaborador_id = %L WHERE id = %L', pg_temp.u('c4'), pg_temp.u('94c9')))), 'despesa e hora extra nao trocam de pessoa');
SELECT pg_temp.confere(NOT pg_temp.grava(format('UPDATE solicitacoes_hora_extra SET aprovado_por = %L WHERE id = %L', pg_temp.u('1'), pg_temp.u('94c9'))), 'hora extra: nao escreve quem aprovou');
DO $$ BEGIN PERFORM decidir_pedido_da_equipe('hora_extra', pg_temp.u('94c9'), true); END $$;
RESET ROLE;
SELECT pg_temp.confere((SELECT aprovado_por = pg_temp.u('3') AND aprovado_em IS NOT NULL FROM solicitacoes_hora_extra WHERE id = pg_temp.u('94c9')), 'hora extra: quem aprovou e quem esta logado');
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.banco_novo('c9', 'b1')) AND NOT pg_temp.grava(pg_temp.banco_novo('b3', 'a1')), 'banco de horas: a pessoa tem de ser da empresa informada');
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.banco('b3')) AND NOT pg_temp.grava(pg_temp.banco_novo('b3', 'b1')), 'banco de horas: o proprio cadastro em outra empresa tambem e dele');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: gestor sem login ligado'; SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000007","role":"authenticated"}';
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.aprova('c7')) OR pg_temp.grava(pg_temp.extra('c7')) OR pg_temp.grava(pg_temp.banco('c7')) OR pg_temp.grava(pg_temp.banco_novo('c7', 'a1'))), 'nao decide por si');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.aprova('c9')) OR pg_temp.grava(pg_temp.extra('c9')) OR pg_temp.grava(pg_temp.banco('c9')) OR pg_temp.grava(pg_temp.banco_novo('c9', 'a1'))), 'nao decide por outro');
SELECT 'papel: RH sem login ligado'; SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}';
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.aprova('c6')) OR pg_temp.grava(pg_temp.extra('c6')) OR pg_temp.grava(pg_temp.banco('c6')) OR pg_temp.grava(pg_temp.banco_novo('c6', 'a1'))), 'nao decide por si');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.aprova('c9')) OR pg_temp.grava(pg_temp.extra('c9')) OR pg_temp.grava(pg_temp.banco('c9')) OR pg_temp.grava(pg_temp.banco_novo('c9', 'a1'))), 'nao decide por outro');
RESET ROLE; UPDATE auth.users SET email = 'outro@teste.invalid' WHERE id = pg_temp.u('6'); SET LOCAL ROLE authenticated;
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.aprova('c6')) OR pg_temp.grava(pg_temp.extra('c6')) OR pg_temp.grava(pg_temp.banco('c6'))), 'trocar o e-mail do login nao abre a propria linha');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.confere(pg_temp.grava(pg_temp.banco('c3')) AND pg_temp.grava(pg_temp.extra('c3')) AND pg_temp.grava(pg_temp.aprova('c3')) AND pg_temp.grava(pg_temp.aprova('c6')) AND pg_temp.grava(pg_temp.extra('c7')), 'decide pelo gestor e por quem nao tem login ligado');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.banco('c2')) OR pg_temp.grava(pg_temp.banco_novo('c2', 'a1')) OR pg_temp.grava(pg_temp.extra('c2')) OR pg_temp.grava(pg_temp.aprova('c2'))), 'nao decide pela propria linha');
DO $$ BEGIN PERFORM aprovar_despesa(pg_temp.u('92c9')); END $$;
SELECT pg_temp.confere(NOT pg_temp.grava(format('UPDATE despesas SET valor = 999 WHERE id = %L', pg_temp.u('92c9'))), 'valor decidido nao muda');
SELECT pg_temp.confere(pg_temp.grava(format('UPDATE despesas SET status = ''integrado_folha'', integrado_folha_em = now() WHERE id = %L', pg_temp.u('92c9'))) AND pg_temp.grava(format('UPDATE despesas SET status = ''pago'' WHERE id = %L', pg_temp.u('92c9'))), 'despesa aprovada: integra a folha e marca paga');

-- a ligacao do login: f1 e um cadastro vazio, sem login; b2 e o cadastro do proprio RH na empresa B, ainda sem login
RESET ROLE; SET LOCAL session_replication_role = replica;
INSERT INTO user_empresas(user_id, empresa_id) VALUES (pg_temp.u('2'), pg_temp.u('b1'));
INSERT INTO colaboradores(id, empresa_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base, status)
VALUES (pg_temp.u('f1'), pg_temp.u('a1'), 'Cadastro Vazio', '12121212121', 'Mae', '2020-01-01', 'Analista', 'RH', 1, 'ativo'),
       (pg_temp.u('b2'), pg_temp.u('b1'), 'RH Ficticio', '777.777.777-77', 'Mae', '2020-01-01', 'Analista', 'RH', 1, 'ativo');
UPDATE auth.users SET email_confirmed_at = now() WHERE id IN (pg_temp.u('6'), pg_temp.u('7'));
UPDATE colaboradores SET supervisor_id = pg_temp.u('c7') WHERE id = pg_temp.u('c3');
SET LOCAL session_replication_role = origin; SET LOCAL ROLE authenticated;
CREATE FUNCTION pg_temp.cadastro(i text, c text, v text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE colaboradores SET %I = %L WHERE id = %L', c, v, pg_temp.u(i)) $$;
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cadastro('c2', 'user_id', NULL)) OR pg_temp.grava(pg_temp.cadastro('c2', 'user_id', pg_temp.u('6')::text)) OR pg_temp.grava(pg_temp.cadastro('b2', 'user_id', pg_temp.u('2')::text))), 'nao solta, nao troca e nao escolhe a ligacao do proprio login');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cadastro('c2', 'cpf', '13131313131')) OR pg_temp.grava(pg_temp.cadastro('b2', 'cpf', '13131313131'))), 'nao muda o proprio CPF, nem no cadastro da outra empresa');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.cadastro('f1', 'user_id', pg_temp.u('6')::text)) AND pg_temp.grava(pg_temp.cadastro('f1', 'cpf', '13131313131')) AND pg_temp.grava(pg_temp.cadastro('c2', 'cargo', 'Outro')), 'liga o login de outra pessoa, corrige o CPF de outra pessoa e o resto do proprio cadastro');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}';
SELECT 'papel: RH sem login ligado, escolhendo o cadastro';
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.cadastro('f1', 'user_id', pg_temp.u('6')::text)), 'nao se liga a um cadastro vazio');
SELECT pg_temp.confere(NOT pg_temp.grava(format('INSERT INTO colaboradores(empresa_id, user_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base) VALUES (%L, %L, ''X'', ''14141414141'', ''M'', ''2020-01-01'', ''X'', ''X'', 1)', pg_temp.u('a1'), pg_temp.u('6'))), 'nao cria cadastro ja ligado a si');
DO $$ DECLARE n integer; BEGIN
  -- o e-mail do login foi trocado acima: ninguem o tem ate a propria conta escrever no cadastro vazio
  UPDATE colaboradores SET email_corporativo = 'outro@teste.invalid' WHERE id = pg_temp.u('f1');
  SELECT count(*) INTO n FROM vincular_colaborador_ao_usuario();
  PERFORM pg_temp.confere(n = 0, 'nao liga pelo e-mail que a propria conta escreveu');
END $$;
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.aprova('c6')), 'escrever o proprio e-mail num cadastro vazio nao liga nem abre a propria despesa');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000007","role":"authenticated"}';
SELECT pg_temp.confere((SELECT count(*) = 1 FROM vincular_colaborador_ao_usuario()), 'e-mail escrito por outra pessoa: a ligacao automatica continua');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.aprova('c3')) AND NOT pg_temp.grava(pg_temp.aprova('c7')), 'depois de ligado decide por quem responde a ele, nao por si');

-- cancelar a propria despesa
CREATE FUNCTION pg_temp.cancela(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('SELECT cancelar_despesa_propria(%L)', pg_temp.u('92' || p)) $$;
SELECT pg_temp.confere(pg_temp.grava(pg_temp.cancela('c7')) AND NOT pg_temp.grava(pg_temp.cancela('c3')), 'gestor cancela a propria despesa pendente, nao a de outro por este caminho');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum, cancelar';
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cancela('c3')) OR pg_temp.grava(pg_temp.cancela('c9'))), 'nao cancela a de outra pessoa');
DO $$ BEGIN PERFORM cancelar_despesa_propria(pg_temp.u('92c4')); END $$;
SELECT pg_temp.confere((SELECT status = 'cancelado' AND valor = 10 AND aprovado_por IS NULL FROM despesas WHERE id = pg_temp.u('92c4')), 'cancela a propria pendente; a linha fica guardada');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cancela('c4')) OR pg_temp.grava(pg_temp.despesa('c4', 'pendente')) OR pg_temp.grava(format('UPDATE despesas SET valor = 1 WHERE id = %L', pg_temp.u('92c4')))), 'cancelada nao volta nem muda');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.banco('c4')) OR pg_temp.grava(pg_temp.aprova('c4')) OR pg_temp.grava(pg_temp.extra('c4'))), 'nao grava nada desta empresa');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT 'papel: administrador';
SELECT pg_temp.confere(pg_temp.grava(pg_temp.banco('c4')) AND pg_temp.grava(pg_temp.aprova('c3')) AND pg_temp.grava(pg_temp.cadastro('c4', 'cpf', '15151515151')), 'decide por todos e corrige qualquer cadastro');
RESET ROLE;
