-- Provas da 20261229130000, com dados ficticios da ensaio-semente.sql. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
SET LOCAL session_replication_role = replica;
INSERT INTO colaboradores(id, empresa_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base, status, data_desligamento)
SELECT pg_temp.u(i), pg_temp.u('a1'), 'Pessoa ' || s, c, 'Mae', '2020-01-01', 'Vendedor', 'Vendas', 3000, s::status_colaborador, d
  FROM (VALUES ('d1', '44444444444', 'afastado', NULL::date), ('d2', '55555555555', 'ferias', NULL), ('d3', '66666666666', 'ativo', '2099-01-31'),
               ('d4', '77777777777', 'desligado', '2026-12-01'), ('d5', '88888888888', 'pendente', NULL)) x(i, c, s, d);
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE service_role;
SELECT 'papel: conta de servico';
SELECT pg_temp.espera((SELECT array_agg(right(id::text, 2) || ' ' || status || ' ' || COALESCE(data_desligamento::text, '-') ORDER BY id) = ARRAY['d1 ativo -', 'd2 ativo -', 'd3 ativo -', 'd4 desligado 2026-12-01']
  FROM vw_colaboradores_completo WHERE id BETWEEN pg_temp.u('d1') AND pg_temp.u('d9')), 'quem esta fora segue ativo, sem motivo; quem saiu aparece com a data; saida futura e cadastro pendente nao aparecem');
SELECT pg_temp.espera(EXISTS (SELECT 1 FROM vw_colaboradores_completo v WHERE v.empresa_id = pg_temp.u('a1') AND v.nome_completo = 'Pessoa desligado' AND v.empresa_nome IS NOT DISTINCT FROM (SELECT nome_fantasia FROM empresas WHERE id = v.empresa_id)), 'empresa, setor e cargo continuam vindo');
RESET ROLE;
DO $$ DECLARE r text; n text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    PERFORM set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}', true);
    EXECUTE format('SET LOCAL ROLE %I', r);
    BEGIN PERFORM 1 FROM public.vw_colaboradores_completo; RAISE EXCEPTION 'FALHOU: % leu', r USING ERRCODE = 'P0099'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
    RESET ROLE;
  END LOOP; END $$;
SELECT 'ok: visitante e conta de pessoa, mesmo administrador, nao leem';
