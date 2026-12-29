-- Provas da leitura de ausencias, com dados ficticios da ensaio-semente.sql. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
SET LOCAL session_replication_role = replica;
UPDATE colaboradores SET supervisor_id = pg_temp.u('c3') WHERE id IN (pg_temp.u('c4'), pg_temp.u('c9'));
INSERT INTO ferias(id, empresa_id, colaborador_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_gozo, salario_base, valor_ferias, valor_terco, valor_total, valor_liquido, status, cancelado)
SELECT pg_temp.u(i), pg_temp.u('a1'), pg_temp.u('c4'), pg_temp.u('ff'), d, d + 9, 10, 98765.43, 98765.43, 1, 1, 1, s, c
  FROM (VALUES ('601', '2027-03-01'::date, 'aprovada', false), ('602', '2027-04-01', 'solicitada', false), ('603', '2027-05-01', 'aprovada', true), ('604', '2027-06-01', 'rejeitada', false)) x(i, d, s, c);
INSERT INTO afastamentos(id, empresa_id, colaborador_id, tipo, data_inicio, data_fim_prevista, data_fim_real, cid, status)
SELECT pg_temp.u(i), pg_temp.u('a1'), pg_temp.u('c9'), (enum_range(NULL::tipo_afastamento))[1], d, d + 30, r, 'Z00', s::status_afastamento
  FROM (VALUES ('605', '2027-03-05'::date, NULL::date, 'ativo'), ('606', '2027-07-01', '2027-07-03', 'encerrado'), ('607', '2027-08-01', NULL, 'cancelado')) x(i, d, r, s);
-- pessoas fora hoje, uma de cada jeito, e uma terceira que so esta ativa
INSERT INTO colaboradores(id, empresa_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base, status, created_at)
SELECT pg_temp.u(i), pg_temp.u('a1'), n, c, 'Mae', '2020-01-01', 'Vendedor', d, 3000, s::status_colaborador, now()
  FROM (VALUES ('d1', 'Dora Ficticia', '44444444444', 'Compras', 'afastado'), ('d2', 'Eva Ficticia', '55555555555', 'Estoque', 'ferias'), ('d3', 'Ivo Ficticio', '66666666666', 'Portaria', 'ativo')) x(i, n, c, d, s);
INSERT INTO ferias(id, empresa_id, colaborador_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_gozo, salario_base, valor_ferias, valor_terco, valor_total, valor_liquido, status, cancelado)
VALUES (pg_temp.u('611'), pg_temp.u('a1'), pg_temp.u('d2'), pg_temp.u('ff'), CURRENT_DATE - 3, CURRENT_DATE + 6, 10, 1, 1, 1, 1, 1, 'em_gozo', false);
INSERT INTO afastamentos(id, empresa_id, colaborador_id, tipo, data_inicio, data_fim_prevista, cid, status, dias_total)
VALUES (pg_temp.u('612'), pg_temp.u('a1'), pg_temp.u('d1'), 'doenca', CURRENT_DATE - 20, CURRENT_DATE + 40, 'F32', 'ativo', 61);
UPDATE colaboradores SET supervisor_id = pg_temp.u('c3') WHERE id IN (pg_temp.u('d2'), pg_temp.u('d3'));
-- periodos de ferias: um normal e um perdido de quem responde ao gestor, um de quem nao responde
INSERT INTO periodos_aquisitivos(id, empresa_id, colaborador_id, numero_periodo, data_inicio, data_fim, dias_direito, dias_descontados, status, perdeu_direito, motivo_perda)
VALUES (pg_temp.u('621'), pg_temp.u('a1'), pg_temp.u('c4'), 1, '2024-01-01', '2024-12-31', 0, 0, 'em_aquisicao', true, 'Afastamento de saude por mais de seis meses'),
       (pg_temp.u('622'), pg_temp.u('a1'), pg_temp.u('c4'), 2, '2025-01-01', '2025-12-31', 30, 0, 'em_aquisicao', false, NULL),
       (pg_temp.u('623'), pg_temp.u('a1'), pg_temp.u('d1'), 1, '2025-01-01', '2025-12-31', 30, 0, 'em_aquisicao', false, NULL);
SET LOCAL session_replication_role = origin;
INSERT INTO registros_ponto(id, empresa_id, colaborador_id, data, tipo_dia) VALUES (pg_temp.u('631'), pg_temp.u('a1'), pg_temp.u('c9'), '2026-12-02', 'ausente');
REFRESH MATERIALIZED VIEW mv_afastamento_summary; REFRESH MATERIALIZED VIEW mv_headcount_daily; REFRESH MATERIALIZED VIEW mv_ferias_balance;
CREATE FUNCTION pg_temp.ind() RETURNS jsonb LANGUAGE sql AS $$ SELECT get_indicadores_pessoal(pg_temp.u('a1'), 90, 12) $$;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias) AND (SELECT count(*) = 0 FROM afastamentos), 'continua sem ler as tabelas');
SELECT pg_temp.espera((SELECT array_agg(nome_completo || ' ' || data_inicio || ' ' || data_fim ORDER BY data_inicio) = ARRAY[
  'Comum Ficticio 2027-03-01 2027-03-10', 'Outro Ficticio 2027-03-05 2027-04-04', 'Outro Ficticio 2027-07-01 2027-07-03'] FROM ausencias_da_equipe WHERE data_inicio > CURRENT_DATE), 've nome e datas do que esta confirmado');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ausencias_da_equipe a WHERE a::text ~ '98765|Z00|ferias|afast'), 'nao da para saber valor, motivo nem se e ferias ou saude');
-- situacao e indicadores de quem nao e do RH
SELECT pg_temp.espera((SELECT array_agg(DISTINCT status::text) = ARRAY['ausente'] FROM colaboradores_publicos WHERE id IN (pg_temp.u('d1'), pg_temp.u('d2'))), 'diretorio: de ferias ou afastado, so diz ausente');
SELECT pg_temp.espera((SELECT array_agg(DISTINCT status::text) = ARRAY['ausente'] FROM colaboradores_visiveis() WHERE id IN (pg_temp.u('d1'), pg_temp.u('d2'))), 'cadastro visivel: so diz ausente');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM colaboradores_publicos WHERE status::text IN ('ferias', 'afastado')) AND (SELECT count(*) = 0 FROM v_colaboradores_pii_projetada WHERE status::text IN ('ferias', 'afastado')), 'filtrar pela situacao real nao devolve ninguem');
SELECT pg_temp.espera((SELECT bool_and(x ->> 'tipo' IS NULL) AND sum((x ->> 'total')::int) = 1 FROM jsonb_array_elements(pg_temp.ind() -> 'absenteismo') x), 'indicadores: total de ausencias da equipe, sem tipo');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM jsonb_array_elements(pg_temp.ind() -> 'cadastros_diarios') x WHERE x ->> 'status' IN ('ferias', 'afastado')), 'indicadores: cadastros por dia sem a situacao real');
SELECT pg_temp.espera((SELECT count(*) = 2 AND bool_and(x ->> 'em_ferias' IS NULL AND x ->> 'afastados' IS NULL AND x ->> 'ausentes' = '1') FROM jsonb_array_elements(pg_temp.ind() -> 'cadastros_por_departamento') x WHERE x ->> 'departamento' IN ('Compras', 'Estoque')), 'indicadores: setor de uma pessoa so diz ausente');
SELECT pg_temp.espera((SELECT count(*) FILTER (WHERE x ->> 'nome' IN ('Dora Ficticia', 'Eva Ficticia')) = 0 AND count(*) FILTER (WHERE x ->> 'nome' = 'Ivo Ficticio') = 1 AND bool_and(x ->> 'gozos_12m' IS NULL) FROM jsonb_array_elements(pg_temp.ind() -> 'ferias_saldo') x), 'saldo de ferias: so quem esta ativo');
SELECT pg_temp.espera((SELECT array_agg(x ->> 'nome' ORDER BY x ->> 'nome') = ARRAY['Comum Ficticio', 'Ivo Ficticio', 'Outro Ficticio'] FROM jsonb_array_elements(pg_temp.ind() -> 'ferias_saldo') x) AND (pg_temp.ind() -> 'ferias_resumo' ->> 'colaboradores') = '3', 'saldo de ferias: so de quem responde a ele, no nome e no total');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM periodos_aquisitivos), 'periodo de ferias: nao le direto, nem da equipe');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM registros_ponto), 'dia do ponto: nao le direto');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ausencias_da_equipe WHERE colaborador_id = pg_temp.u('d1')) AND (SELECT count(*) = 1 FROM ausencias_da_equipe WHERE colaborador_id = pg_temp.u('d2')), 've as datas de quem responde a ele, nao as de outro setor');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT pg_temp.espera((SELECT count(*) = 1 AND bool_and(tipo_dia = 'ausente' AND hash_digital = encode(extensions.digest(colaborador_id::text || data::text || 'ausente', 'sha256'), 'hex')) FROM registros_ponto WHERE id = pg_temp.u('631')), 'dia do ponto so diz ausente, tambem no codigo do dia');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT pg_temp.espera(pg_temp.ind()::text !~ '(doenca|F32|"afastado"|"ferias")', 'indicadores: nenhuma marca de motivo');
SELECT pg_temp.espera((SELECT afastados IS NULL AND ausentes = 1 AND total_colaboradores = 5 FROM vw_dashboard_time WHERE empresa_id = pg_temp.u('a1')), 'contagem: so a equipe dele, e so diz ausentes');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.espera((SELECT count(*) = 1 AND bool_and(colaborador_id = pg_temp.u('c4')) FROM ausencias_da_equipe), 've so as proprias');
SELECT pg_temp.espera((SELECT count(*) = 2 FROM periodos_aquisitivos), 'le os proprios periodos, o perdido tambem');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.espera((SELECT count(*) = 5 FROM ausencias_da_equipe), 've a empresa');
SELECT pg_temp.espera((SELECT count(*) = 3 AND count(motivo_perda) = 1 FROM periodos_aquisitivos), 've todos os periodos e o motivo da perda');
SELECT pg_temp.espera((SELECT array_agg(status::text ORDER BY id) = ARRAY['afastado', 'ferias'] FROM colaboradores_publicos WHERE id IN (pg_temp.u('d1'), pg_temp.u('d2'))) AND (SELECT count(*) = 0 FROM colaboradores_visiveis() WHERE status::text = 'ausente'), 'continua vendo a situacao real');
SELECT pg_temp.espera((SELECT bool_or(x ->> 'tipo' = 'doenca') FROM jsonb_array_elements(pg_temp.ind() -> 'absenteismo') x) AND (SELECT count(*) = 1 FROM jsonb_array_elements(pg_temp.ind() -> 'ferias_saldo') x WHERE x ->> 'nome' = 'Eva Ficticia' AND x ->> 'gozos_12m' = '0'), 'continua com os indicadores completos');
DO $$ BEGIN UPDATE colaboradores SET status = 'ausente' WHERE id = pg_temp.u('d3'); RAISE EXCEPTION 'FALHOU: gravou ausente' USING ERRCODE = 'P0099'; EXCEPTION WHEN check_violation THEN NULL; END $$;
SELECT 'ok: ausente nao se grava no cadastro';
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ausencias_da_equipe), 'nao ve ninguem desta empresa');
RESET ROLE; SET LOCAL ROLE anon;
DO $$ BEGIN PERFORM 1 FROM public.ausencias_da_equipe; RAISE EXCEPTION 'FALHOU: visitante leu'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT 'ok: visitante nao le';
RESET ROLE;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['atestado', 'licenca', 'ferias', 'falta'] LOOP
  BEGIN UPDATE registros_ponto SET tipo_dia = t WHERE id = pg_temp.u('631'); RAISE EXCEPTION 'FALHOU: gravou % no dia do ponto', t USING ERRCODE = 'P0099'; EXCEPTION WHEN check_violation THEN NULL; END;
END LOOP; END $$;
SELECT 'ok: o dia do ponto nao aceita motivo';
