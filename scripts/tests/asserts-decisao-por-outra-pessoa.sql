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
DO $$ BEGIN UPDATE despesas SET valor = 999 WHERE id = pg_temp.u('92c9'); END $$;
SELECT pg_temp.confere((SELECT status = 'pendente' AND aprovado_por IS NULL AND aprovado_em IS NULL AND valor = 999 FROM despesas WHERE id = pg_temp.u('92c9'))
  AND (SELECT count(*) = 1 FROM audit_log WHERE tabela = 'despesas' AND registro_id = pg_temp.u('92c9') AND dados_anteriores ->> 'status' = 'aprovado' AND dados_anteriores ->> 'aprovado_por' = pg_temp.u('2')::text AND dados_novos ->> 'status' = 'pendente'),
  'despesa: mudou o valor aprovado, volta a pendente sem assinatura, e a trilha guarda a aprovacao');
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.aprova('c9')), 'despesa: quem escreveu o valor nao aprova');
INSERT INTO despesas(id, empresa_id, colaborador_id, categoria, descricao, valor, data_despesa, status) VALUES (pg_temp.u('9200'), pg_temp.u('a1'), pg_temp.u('c9'), 'outros', 'x', 10, current_date, 'pendente');
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.aprova('00')) AND pg_temp.grava(format('SELECT rejeitar_despesa(%L, ''sem nota'')', pg_temp.u('9200'))), 'despesa: quem lancou para outra pessoa nao aprova');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT pg_temp.confere(pg_temp.grava(pg_temp.aprova('00')) AND pg_temp.grava(pg_temp.aprova('c9')), 'despesa: outra pessoa aprova');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
DO $$ BEGIN PERFORM aprovar_despesa(pg_temp.u('92c9')); UPDATE despesas SET status = 'pendente' WHERE id = pg_temp.u('92c9'); END $$;
SELECT pg_temp.confere((SELECT aprovado_por IS NULL AND aprovado_em IS NULL FROM despesas WHERE id = pg_temp.u('92c9')), 'despesa: devolvida a pendente perde a assinatura');
DO $$ BEGIN PERFORM aprovar_despesa(pg_temp.u('92c9')); END $$;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT pg_temp.confere(pg_temp.grava(format('UPDATE despesas SET status = ''integrado_folha'', integrado_folha_em = now() WHERE id = %L', pg_temp.u('92c9'))) AND pg_temp.grava(format('UPDATE despesas SET status = ''pago'' WHERE id = %L', pg_temp.u('92c9'))), 'despesa aprovada: integra a folha e marca paga');
DO $$ BEGIN UPDATE despesas SET status = 'pago' WHERE id = pg_temp.u('92c9'); END $$;
SELECT pg_temp.confere(NOT pg_temp.grava(format('UPDATE despesas SET valor = 5 WHERE id = %L', pg_temp.u('92c9'))) AND NOT pg_temp.grava(format('UPDATE despesas SET data_despesa = data_despesa - 1 WHERE id = %L', pg_temp.u('92c9'))), 'despesa paga: valor e data nao mudam');
CREATE FUNCTION pg_temp.situacao(s text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE despesas SET status = %L WHERE id = %L', s, pg_temp.u('92c9')) $$;
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.situacao('pendente')) OR pg_temp.grava(pg_temp.situacao('aprovado')) OR pg_temp.grava(pg_temp.situacao('integrado_folha')) OR pg_temp.grava(pg_temp.situacao('cancelado'))), 'despesa paga: nao volta atras');
RESET ROLE; SET LOCAL session_replication_role = replica; UPDATE despesas SET status = 'integrado_folha' WHERE id = pg_temp.u('92c9'); SET LOCAL session_replication_role = origin; SET LOCAL ROLE authenticated;
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.situacao('pendente')) OR pg_temp.grava(pg_temp.situacao('aprovado')) OR pg_temp.grava(pg_temp.situacao('cancelado'))) AND pg_temp.grava(pg_temp.situacao('pago')), 'despesa na folha: so vira paga');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.situacao('pendente')), 'despesa na folha: nem o administrador devolve');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';

-- a trilha diz quem escreveu: ninguem inclui linha nela por fora
CREATE FUNCTION pg_temp.trilha(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('INSERT INTO audit_log(tabela, registro_id, acao, campos_alterados, user_id, created_at) VALUES (''despesas'', %L, ''UPDATE'', ''{valor}'', %L, now() + interval ''1 hour'')', pg_temp.u('92c3'), pg_temp.u(p)) $$;
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.trilha('2')) AND pg_temp.grava(format('SELECT registrar_auditoria(''despesas'', %L, ''VISUALIZACAO'', NULL, NULL, %L)', pg_temp.u('92c3'), pg_temp.u('a1'))), 'trilha: RH nao inclui linha direto, e o registro da tela segue');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.trilha('1')), 'trilha: nem o administrador inclui linha direto');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';

-- hora extra: a decisao vale para as horas e o dia decididos; quem lanca fica gravado e nao aprova
DO $$ BEGIN UPDATE solicitacoes_hora_extra SET status = 'aprovada' WHERE id = pg_temp.u('94c3'); UPDATE solicitacoes_hora_extra SET horas_solicitadas = 99 WHERE id = pg_temp.u('94c3'); END $$;
SELECT pg_temp.confere((SELECT status = 'pendente' AND aprovado_por IS NULL AND horas_solicitadas = 99 FROM solicitacoes_hora_extra WHERE id = pg_temp.u('94c3'))
  AND (SELECT count(*) = 1 FROM audit_log WHERE tabela = 'solicitacoes_hora_extra' AND registro_id = pg_temp.u('94c3') AND dados_anteriores ->> 'aprovado_por' = pg_temp.u('2')::text AND dados_novos ->> 'status' = 'pendente'),
  'hora extra: mudou as horas aprovadas, volta a pendente e a trilha guarda a aprovacao');
SELECT pg_temp.confere((SELECT created_by = pg_temp.u('2') FROM solicitacoes_hora_extra WHERE id = pg_temp.u('94c3')) AND NOT pg_temp.grava(pg_temp.extra('c3')), 'hora extra: quem mudou as horas passa a ser quem lancou, e nao aprova');
INSERT INTO solicitacoes_hora_extra(id, empresa_id, colaborador_id, data, horas_solicitadas, motivo, status, created_by) VALUES (pg_temp.u('9400'), pg_temp.u('a1'), pg_temp.u('c9'), current_date, 1, 'x', 'pendente', pg_temp.u('1'));
SELECT pg_temp.confere((SELECT created_by = pg_temp.u('2') FROM solicitacoes_hora_extra WHERE id = pg_temp.u('9400')) AND NOT pg_temp.grava(pg_temp.extra('00')) AND pg_temp.grava(format('UPDATE solicitacoes_hora_extra SET status = ''rejeitada'' WHERE id = %L', pg_temp.u('9400'))), 'hora extra: quem lanca fica gravado e nao aprova');
INSERT INTO banco_horas(id, empresa_id, colaborador_id, data, tipo, horas, created_by) VALUES (pg_temp.u('9100'), pg_temp.u('a1'), pg_temp.u('c9'), current_date, 'credito', '1 hour', pg_temp.u('1'));
UPDATE banco_horas SET motivo = 'x', created_by = pg_temp.u('1') WHERE id = pg_temp.u('9100');
SELECT pg_temp.confere((SELECT created_by = pg_temp.u('2') FROM banco_horas WHERE id = pg_temp.u('9100')), 'banco de horas: quem lancou e quem esta logado');

-- ponto: o dia aprovado perde a aprovacao quando as horas mudam
RESET ROLE;
INSERT INTO registros_ponto(id, empresa_id, colaborador_id, data, entrada_1, saida_1) VALUES (pg_temp.u('9500'), pg_temp.u('a1'), pg_temp.u('c9'), '2026-11-03', '08:00', '12:00');
UPDATE registros_ponto SET aprovado = true, aprovado_por = pg_temp.u('2'), aprovado_em = now() WHERE id = pg_temp.u('9500');
UPDATE registros_ponto SET observacoes = 'x' WHERE id = pg_temp.u('9500');
SELECT pg_temp.confere((SELECT aprovado AND aprovado_por = pg_temp.u('2') FROM registros_ponto WHERE id = pg_temp.u('9500')), 'dia do ponto: observacao nao desfaz a aprovacao');
UPDATE registros_ponto SET saida_1 = '18:00' WHERE id = pg_temp.u('9500');
SELECT pg_temp.confere((SELECT NOT aprovado AND aprovado_por IS NULL AND aprovado_em IS NULL FROM registros_ponto WHERE id = pg_temp.u('9500')), 'dia do ponto: mudou a hora, volta a esperar aprovacao');
INSERT INTO ajustes_ponto(id, registro_ponto_id, colaborador_id, campo_alterado, valor_novo, motivo, status, aprovado_por, aprovado_em) VALUES (pg_temp.u('9600'), pg_temp.u('9500'), pg_temp.u('c9'), 'saida_1', '18:00', 'x', 'aprovado', pg_temp.u('2'), now());
UPDATE ajustes_ponto SET valor_novo = '23:00' WHERE id = pg_temp.u('9600');
SELECT pg_temp.confere((SELECT status = 'pendente' AND aprovado_por IS NULL FROM ajustes_ponto WHERE id = pg_temp.u('9600')), 'ajuste do dia: mudou a hora aprovada, volta a pendente');
SET LOCAL ROLE authenticated;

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
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cadastro('c2', 'user_id', NULL)) OR pg_temp.grava(pg_temp.cadastro('c2', 'user_id', pg_temp.u('6')::text)) OR pg_temp.grava(pg_temp.cadastro('b2', 'user_id', pg_temp.u('2')::text))
  OR pg_temp.grava(pg_temp.cadastro('f1', 'user_id', pg_temp.u('6')::text)) OR pg_temp.grava(pg_temp.cadastro('c4', 'user_id', NULL))), 'RH nao liga, nao solta e nao troca conta nenhuma: e do administrador');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cadastro('c2', 'cpf', '13131313131')) OR pg_temp.grava(pg_temp.cadastro('b2', 'cpf', '13131313131')) OR pg_temp.grava(pg_temp.cadastro('c2', 'email', 'novo@teste.invalid'))), 'nao muda o proprio CPF nem e-mail, nem no cadastro da outra empresa');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cadastro('c4', 'cpf', '13131313131')) OR pg_temp.grava(pg_temp.cadastro('c4', 'email_pessoal', 'novo@teste.invalid'))), 'nao muda CPF nem e-mail de cadastro ja ligado a uma conta');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.cadastro('f1', 'cpf', '777.777.77777')) OR pg_temp.grava(pg_temp.cadastro('f1', 'email_pessoal', ' RH@teste.invalid '))), 'nao poe o proprio CPF nem o proprio e-mail em outro cadastro');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.cadastro('f1', 'cpf', '13131313131')) AND pg_temp.grava(pg_temp.cadastro('f1', 'email', 'novo@teste.invalid')) AND pg_temp.grava(pg_temp.cadastro('c2', 'cargo', 'Outro')) AND pg_temp.grava(pg_temp.cadastro('c4', 'cargo', 'Outro')), 'corrige CPF e e-mail de quem ainda nao tem conta ligada, e o resto de qualquer cadastro');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}';
SELECT 'papel: RH sem conta ligada, escolhendo o cadastro';
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.cadastro('f1', 'user_id', pg_temp.u('6')::text)), 'nao se liga a um cadastro vazio');
SELECT pg_temp.confere(NOT pg_temp.grava(format('INSERT INTO colaboradores(empresa_id, %I, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base) VALUES (%L, %L, ''X'', ''14141414141'', ''M'', ''2020-01-01'', ''X'', ''X'', 1)', c, pg_temp.u('a1'), v)), 'nao cria cadastro com ' || c || ' proprio')
  FROM (VALUES ('user_id', pg_temp.u('6')::text), ('email', 'outro@teste.invalid'), ('email_corporativo', 'Outro@teste.invalid')) x(c, v);
SELECT pg_temp.confere(NOT pg_temp.grava(pg_temp.cadastro('f1', 'email_corporativo', 'outro@teste.invalid')), 'nao escreve o e-mail do proprio login num cadastro vazio');
-- escreve um e-mail que ainda nao e o do login, e depois troca o login para ele
DO $$ BEGIN UPDATE colaboradores SET email_corporativo = 'futuro@teste.invalid' WHERE id = pg_temp.u('f1'); END $$;
RESET ROLE; UPDATE auth.users SET email = 'futuro@teste.invalid' WHERE id = pg_temp.u('6'); SET LOCAL ROLE authenticated;
SELECT pg_temp.confere((SELECT count(*) = 0 FROM vincular_colaborador_ao_usuario()) AND NOT pg_temp.grava(pg_temp.aprova('c6')), 'trocar o login para o e-mail que ele mesmo escreveu nao liga nem abre a propria despesa');
RESET ROLE; UPDATE auth.users SET email = 'outro@teste.invalid' WHERE id = pg_temp.u('6');

SELECT 'papel: conta de servico em nome do RH'; SET LOCAL ROLE service_role;
SET LOCAL request.jwt.claims = '{"role":"service_role"}'; SET LOCAL request.headers = '{"x-solicitante":"00000000-0000-4000-8000-000000000006"}';
SELECT pg_temp.confere(NOT pg_temp.grava(format('INSERT INTO colaboradores(empresa_id, %I, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base) VALUES (%L, %L, ''X'', ''14141414141'', ''M'', ''2020-01-01'', ''X'', ''X'', 1)', c, pg_temp.u('a1'), v)), 'recusa ' || c || ' de quem pediu')
  FROM (VALUES ('user_id', pg_temp.u('6')::text), ('user_id', pg_temp.u('5')::text), ('email', 'outro@teste.invalid')) x(c, v);
DO $$ BEGIN INSERT INTO colaboradores(id, empresa_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base) VALUES (pg_temp.u('f2'), pg_temp.u('a1'), 'Da planilha', '14141414141', 'M', '2020-01-01', 'X', 'X', 1); END $$;
RESET ROLE;
SELECT pg_temp.confere((SELECT count(*) = 1 FROM audit_log WHERE tabela = 'colaboradores' AND registro_id = pg_temp.u('f2') AND user_id = pg_temp.u('6')), 'a trilha guarda quem pediu');
SET LOCAL request.headers = ''; SET LOCAL ROLE service_role;
SELECT pg_temp.confere(pg_temp.grava(pg_temp.cadastro('f2', 'user_id', pg_temp.u('5')::text)), 'carga sem pessoa segue igual');
RESET ROLE; SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated"}'; SET LOCAL request.headers = '{"x-solicitante":"00000000-0000-4000-8000-000000000001"}';
SELECT pg_temp.confere(quem_pediu() = pg_temp.u('6'), 'pessoa logada nao se passa por outra no cabecalho');
SET LOCAL request.headers = '';

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000007","role":"authenticated"}';
SELECT pg_temp.confere((SELECT count(*) = 1 FROM vincular_colaborador_ao_usuario()), 'e-mail escrito por outra pessoa: a ligacao automatica continua');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.aprova('c3')) AND NOT pg_temp.grava(pg_temp.aprova('c7')), 'depois de ligado decide por quem responde a ele, nao por si');
-- o gestor, ligado na empresa A, tem na B um cadastro sem CPF, so com o e-mail dele
RESET ROLE; SET LOCAL session_replication_role = replica;
INSERT INTO user_empresas(user_id, empresa_id) VALUES (pg_temp.u('7'), pg_temp.u('b1'));
INSERT INTO colaboradores(id, empresa_id, nome_completo, nome_mae, data_admissao, cargo, departamento, salario_base, status, email_pessoal, cadastro_incompleto) VALUES (pg_temp.u('b7'), pg_temp.u('b1'), 'Gestor na B', 'Mae', '2020-01-01', 'X', 'X', 1, 'pendente', 'Gestor2@teste.invalid', true);
SET LOCAL session_replication_role = origin; SET LOCAL ROLE authenticated;
SELECT pg_temp.confere(NOT pode_decidir_ajuste_ponto(pg_temp.u('b1'), pg_temp.u('b7')) AND NOT pode_decidir_ajuste_ponto(pg_temp.u('a1'), pg_temp.u('c7')) AND pode_decidir_ajuste_ponto(pg_temp.u('a1'), pg_temp.u('c9')), 'reconhece a si mesmo tambem pelo e-mail, na outra empresa');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.aprova('c3')) AND NOT pg_temp.grava(pg_temp.aprova('c7')), 'depois de ligado decide pelos outros, nao por si');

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
SELECT pg_temp.confere(pg_temp.grava(pg_temp.banco('c4')) AND pg_temp.grava(pg_temp.aprova('c3')) AND pg_temp.grava(pg_temp.cadastro('c4', 'cpf', '15151515151')) AND pg_temp.grava(pg_temp.cadastro('f1', 'user_id', pg_temp.u('6')::text)), 'decide por todos, corrige qualquer cadastro e liga a conta');
RESET ROLE;
