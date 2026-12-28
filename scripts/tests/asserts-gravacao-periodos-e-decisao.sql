-- Provas da 20261227180000 e da 20261227181000, com dados ficticios da ensaio-semente.sql. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
-- roda o comando e desfaz: true se mudou alguma linha, false se a regra recusou
CREATE FUNCTION pg_temp.grava(_sql text) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE n integer; BEGIN
  BEGIN EXECUTE _sql; GET DIAGNOSTICS n = ROW_COUNT; RAISE EXCEPTION USING ERRCODE = 'P0098', MESSAGE = n::text;
  EXCEPTION WHEN SQLSTATE 'P0098' THEN RETURN SQLERRM::integer > 0; WHEN insufficient_privilege THEN RETURN false; END;
END $$;
CREATE FUNCTION pg_temp.confere(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
-- comandos sobre a linha de uma pessoa
CREATE FUNCTION pg_temp.periodo(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE periodos_aquisitivos SET dias_direito = 30, dias_descontados = 0 WHERE id = %L', pg_temp.u('90' || p)) $$;
CREATE FUNCTION pg_temp.periodo_novo(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('INSERT INTO periodos_aquisitivos(empresa_id, colaborador_id, numero_periodo, data_inicio, data_fim, dias_direito, status) VALUES (%L, %L, 2, ''2027-01-01'', ''2027-12-31'', 30, ''adquirido'')', pg_temp.u('a1'), pg_temp.u(p)) $$;
CREATE FUNCTION pg_temp.apaga(t text, i text) RETURNS text LANGUAGE sql AS $$ SELECT format('DELETE FROM %I WHERE id = %L', t, pg_temp.u(i)) $$;
CREATE FUNCTION pg_temp.banco(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE banco_horas SET horas = ''9 hours'' WHERE id = %L', pg_temp.u('91' || p)) $$;
CREATE FUNCTION pg_temp.banco_novo(p text, e text) RETURNS text LANGUAGE sql AS $$ SELECT format('INSERT INTO banco_horas(empresa_id, colaborador_id, data, tipo, horas) VALUES (%s, %L, current_date, ''credito'', ''2 hours'')', CASE WHEN e IS NULL THEN 'NULL' ELSE quote_literal(pg_temp.u(e)) END, pg_temp.u(p)) $$;
CREATE FUNCTION pg_temp.despesa(p text, s text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE despesas SET status = %L, valor = 20 WHERE id = %L', s, pg_temp.u('92' || p)) $$;
CREATE FUNCTION pg_temp.extra(p text) RETURNS text LANGUAGE sql AS $$ SELECT format('UPDATE solicitacoes_hora_extra SET status = ''aprovada'' WHERE id = %L', pg_temp.u('94' || p)) $$;

SET LOCAL session_replication_role = replica;
INSERT INTO periodos_aquisitivos(id, empresa_id, colaborador_id, numero_periodo, data_inicio, data_fim, dias_direito, dias_descontados, faltas_periodo, status) SELECT pg_temp.u('90' || p), pg_temp.u('a1'), pg_temp.u(p), 1, '2026-01-01', '2026-12-31', 12, 18, 20, 'adquirido' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
INSERT INTO banco_horas(id, empresa_id, colaborador_id, data, tipo, horas) SELECT pg_temp.u('91' || p), pg_temp.u('a1'), pg_temp.u(p), current_date, 'credito', '1 hour' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
INSERT INTO despesas(id, empresa_id, colaborador_id, categoria, descricao, valor, data_despesa, status) SELECT pg_temp.u('92' || p), pg_temp.u('a1'), pg_temp.u(p), 'outros', 'x', 10, current_date, 'pendente' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
INSERT INTO solicitacoes_hora_extra(id, empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) SELECT pg_temp.u('94' || p), pg_temp.u('a1'), pg_temp.u(p), current_date, 2, 'x', 'pendente' FROM unnest(ARRAY['c3', 'c4', 'c9']) p;
INSERT INTO beneficio_regras_elegibilidade(id, empresa_id) VALUES (pg_temp.u('930'), pg_temp.u('a1'));
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.confere((SELECT count(*) = 1 FROM periodos_aquisitivos WHERE id = pg_temp.u('90c4')), 'continua lendo o proprio periodo');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.periodo('c4')) OR pg_temp.grava(pg_temp.periodo_novo('c4')) OR pg_temp.grava(pg_temp.apaga('periodos_aquisitivos', '90c4'))), 'nao altera, nao cria e nao apaga periodo');
SELECT pg_temp.confere(NOT pg_temp.grava(format('UPDATE beneficio_regras_elegibilidade SET tempo_casa_minimo = 0 WHERE id = %L', pg_temp.u('930'))), 'nao altera regra de beneficio');
SELECT pg_temp.confere(pg_temp.grava(format('UPDATE despesas SET comprovante_url = ''a.pdf'' WHERE id = %L', pg_temp.u('92c4'))) AND NOT pg_temp.grava(pg_temp.despesa('c4', 'aprovado')), 'junta o comprovante da propria despesa e nao aprova');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.confere((SELECT count(*) = 3 FROM periodos_aquisitivos WHERE id IN (pg_temp.u('90c3'), pg_temp.u('90c4'), pg_temp.u('90c9'))), 'continua lendo os periodos');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.periodo('c3')) OR pg_temp.grava(pg_temp.periodo('c9')) OR pg_temp.grava(pg_temp.periodo_novo('c9')) OR pg_temp.grava(pg_temp.apaga('periodos_aquisitivos', '90c9'))), 'nao grava periodo, nem dele nem de outros');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.banco('c9')) AND pg_temp.grava(pg_temp.banco_novo('c9', 'a1')) AND pg_temp.grava(pg_temp.apaga('banco_horas', '91c9')), 'banco de horas: lanca pelos outros');
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.banco('c3')) OR pg_temp.grava(pg_temp.banco_novo('c3', 'a1')) OR pg_temp.grava(pg_temp.banco_novo('c3', NULL)) OR pg_temp.grava(pg_temp.apaga('banco_horas', '91c3'))), 'banco de horas: nao lanca para si');
SELECT pg_temp.confere(NOT pg_temp.grava(format('UPDATE banco_horas SET colaborador_id = %L WHERE id = %L', pg_temp.u('c3'), pg_temp.u('91c9'))), 'banco de horas: nao passa a linha de outro para si');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.extra('c9')) AND NOT pg_temp.grava(pg_temp.extra('c3')), 'hora extra: decide pelos outros, nao pela propria');
SELECT pg_temp.confere(pg_temp.grava(format('INSERT INTO solicitacoes_hora_extra(empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) VALUES (%L, %L, current_date, 2, ''x'', ''pendente'')', pg_temp.u('a1'), pg_temp.u('c3')))
  AND NOT pg_temp.grava(format('INSERT INTO solicitacoes_hora_extra(empresa_id, colaborador_id, data, horas_solicitadas, motivo, status) VALUES (%L, %L, current_date, 2, ''x'', ''aprovada'')', pg_temp.u('a1'), pg_temp.u('c3'))), 'hora extra: pede para si, sempre pendente');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.despesa('c9', 'aprovado')) AND pg_temp.grava(pg_temp.despesa('c3', 'pendente')) AND NOT pg_temp.grava(pg_temp.despesa('c3', 'aprovado')), 'despesa: decide pelos outros; a propria so corrige');
SELECT pg_temp.confere(pg_temp.grava(format('SELECT aprovar_despesa(%L)', pg_temp.u('92c9'))), 'despesa: a funcao aprova a de outro');
DO $$ BEGIN PERFORM aprovar_despesa(pg_temp.u('92c3')); RAISE EXCEPTION 'FALHOU: aprovou a propria' USING ERRCODE = 'P0099'; EXCEPTION WHEN SQLSTATE 'P0099' THEN RAISE; WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN PERFORM rejeitar_despesa(pg_temp.u('92c3'), 'motivo'); RAISE EXCEPTION 'FALHOU: rejeitou a propria' USING ERRCODE = 'P0099'; EXCEPTION WHEN SQLSTATE 'P0099' THEN RAISE; WHEN OTHERS THEN NULL; END $$;
SELECT 'ok: despesa: a funcao recusa a propria';

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.confere(pg_temp.grava(pg_temp.periodo('c4')) AND pg_temp.grava(pg_temp.periodo_novo('c4')) AND pg_temp.grava(pg_temp.apaga('periodos_aquisitivos', '90c4')), 'grava periodo');
SELECT pg_temp.confere(pg_temp.grava(pg_temp.banco('c3')) AND pg_temp.grava(pg_temp.extra('c3')) AND pg_temp.grava(pg_temp.despesa('c3', 'aprovado')) AND pg_temp.grava(format('UPDATE beneficio_regras_elegibilidade SET tempo_casa_minimo = 0 WHERE id = %L', pg_temp.u('930'))), 'decide pelo gestor e muda regra de beneficio');
-- a rotina que recalcula o periodo pelas faltas continua gravando
INSERT INTO faltas(empresa_id, colaborador_id, data, justificada) VALUES (pg_temp.u('a1'), pg_temp.u('c4'), '2026-05-04', false);
SELECT pg_temp.confere((SELECT faltas_periodo = 1 AND dias_direito = 30 FROM periodos_aquisitivos WHERE id = pg_temp.u('90c4')), 'falta lancada recalcula o periodo');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.confere(NOT (pg_temp.grava(pg_temp.periodo('c4')) OR pg_temp.grava(pg_temp.periodo_novo('c4')) OR pg_temp.grava(pg_temp.banco('c4')) OR pg_temp.grava(pg_temp.despesa('c4', 'aprovado')) OR pg_temp.grava(pg_temp.extra('c4'))), 'nao grava nada desta empresa');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT 'papel: administrador';
SELECT pg_temp.confere(pg_temp.grava(pg_temp.periodo('c4')) AND pg_temp.grava(pg_temp.banco('c4')) AND pg_temp.grava(pg_temp.despesa('c4', 'aprovado')), 'grava');
RESET ROLE;
