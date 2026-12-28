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
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ferias) AND (SELECT count(*) = 0 FROM afastamentos), 'continua sem ler as tabelas');
SELECT pg_temp.espera((SELECT array_agg(nome_completo || ' ' || data_inicio || ' ' || data_fim ORDER BY data_inicio) = ARRAY[
  'Comum Ficticio 2027-03-01 2027-03-10', 'Outro Ficticio 2027-03-05 2027-04-04', 'Outro Ficticio 2027-07-01 2027-07-03'] FROM ausencias_da_equipe), 've nome e datas do que esta confirmado');
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ausencias_da_equipe a WHERE a::text ~ '98765|Z00|ferias|afast'), 'nao da para saber valor, motivo nem se e ferias ou saude');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.espera((SELECT count(*) = 1 AND bool_and(colaborador_id = pg_temp.u('c4')) FROM ausencias_da_equipe), 've so as proprias');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.espera((SELECT count(*) = 3 FROM ausencias_da_equipe), 've a empresa');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.espera((SELECT count(*) = 0 FROM ausencias_da_equipe), 'nao ve ninguem desta empresa');
RESET ROLE; SET LOCAL ROLE anon;
DO $$ BEGIN PERFORM 1 FROM public.ausencias_da_equipe; RAISE EXCEPTION 'FALHOU: visitante leu'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT 'ok: visitante nao le';
RESET ROLE;
