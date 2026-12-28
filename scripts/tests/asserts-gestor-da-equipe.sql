-- Provas de que o gestor so alcanca quem responde a ele. Dados ficticios da ensaio-semente.sql; roda em BEGIN..ROLLBACK.
-- c4 responde ao gestor c3; c9 nao tem gestor.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.responde(cmd text) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE 'SELECT ' || cmd; RAISE EXCEPTION 'desfaz' USING ERRCODE = 'ZZ999'; EXCEPTION WHEN SQLSTATE 'ZZ999' THEN RETURN true; END;
EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE = '42501' OR SQLERRM ~* 'sem permiss|acesso negado|pode ser (aprovada|rejeitada)' THEN RETURN false; END IF; RAISE; END $$;
CREATE FUNCTION pg_temp.semeia(_t text, _j jsonb) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c text; BEGIN
  SELECT string_agg(quote_ident(k), ',') INTO c FROM jsonb_object_keys(_j) k
   WHERE EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = ('public.' || _t)::regclass AND a.attname = k AND NOT a.attisdropped);
  EXECUTE format('INSERT INTO public.%1$I (%2$s) SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)', _t, c) USING _j;
END $$;
SET LOCAL session_replication_role = replica;
UPDATE colaboradores SET supervisor_id = pg_temp.u('c3') WHERE id = pg_temp.u('c4');
-- decidir despesa e ponto pede o login ligado a um cadastro
INSERT INTO colaboradores(id, empresa_id, user_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base, status)
VALUES (pg_temp.u('c2'), pg_temp.u('a1'), pg_temp.u('2'), 'RH Ficticio', '77777777777', 'Mae', '2020-01-01', 'Analista', 'RH', 4000, 'ativo');
UPDATE colaboradores SET status = 'afastado' WHERE id = pg_temp.u('c4');
SELECT count(pg_temp.semeia(t, jsonb_build_object('id', pg_temp.u(p || i), 'empresa_id', pg_temp.u('a1'), 'colaborador_id', pg_temp.u('c' || p)) || j))
  FROM (VALUES ('4'), ('9')) x(p), (VALUES
  ('despesas', '10', '{"categoria":"x","descricao":"x","valor":10,"data_despesa":"2026-12-01","tipo":"outro","status":"pendente"}'::jsonb),
  ('registros_ponto', '11', '{"data":"2026-12-04"}'),
  ('batidas_ponto', '12', '{"data":"2026-12-04","hora":"08:00","ordem":1,"tipo":"entrada"}'),
  ('periodos_aquisitivos', '13', '{"data_inicio":"2025-12-01","data_fim":"2026-11-30","dias_direito":30,"numero_periodo":1}'),
  ('ferias_programacao', '14', '{"ano":2027,"mes_previsto":3,"dias_previstos":30,"status":"sugerido_gestor"}'),
  ('epis_fichas', '15', '{"responsavel_nome":"x"}'),
  ('medidas_disciplinares', '16', '{"tipo":"advertencia_verbal","descricao":"x","data_ocorrencia":"2026-12-01","status_workflow":"aguardando_gestor"}')) s(t, i, j);
INSERT INTO storage.buckets(id, name) VALUES ('comprovantes-despesas', 'comprovantes-despesas') ON CONFLICT DO NOTHING;
INSERT INTO storage.objects(bucket_id, name) SELECT 'comprovantes-despesas', pg_temp.u('a1') || '/' || pg_temp.u(p || '10') || '/nota.pdf' FROM unnest(ARRAY['4', '9']) p;
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.espera((SELECT array_agg(id ORDER BY id) = ARRAY[pg_temp.u('c3'), pg_temp.u('c4')] FROM colaboradores_publicos)
  AND (SELECT array_agg(id ORDER BY id) = ARRAY[pg_temp.u('c3'), pg_temp.u('c4')] FROM v_colaboradores_pii_projetada), 'lista a si mesmo e a quem responde a ele');
SELECT pg_temp.espera((SELECT status::text = 'ausente' FROM colaboradores_publicos WHERE id = pg_temp.u('c4')), 'de quem esta afastado, so ve ausente');
SELECT pg_temp.espera((SELECT salario_proj IS NULL AND conta IS NULL FROM v_colaboradores_pii_projetada WHERE id = pg_temp.u('c4')), 'da equipe, sem salario e sem conta');
SELECT pg_temp.espera((SELECT array_agg(DISTINCT colaborador_id) = ARRAY[pg_temp.u('c4')] FROM (SELECT colaborador_id FROM despesas UNION ALL SELECT colaborador_id FROM registros_ponto UNION ALL
  SELECT colaborador_id FROM batidas_ponto UNION ALL SELECT colaborador_id FROM periodos_aquisitivos UNION ALL SELECT colaborador_id FROM ferias_programacao UNION ALL SELECT colaborador_id FROM epis_fichas) t),
  'despesa, ponto, ferias e EPI: so da equipe');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM storage.objects WHERE bucket_id = 'comprovantes-despesas'), 'comprovante: so da equipe');
SELECT pg_temp.espera(pg_temp.responde(format(c, pg_temp.u('4' || i))) AND NOT pg_temp.responde(format(c, pg_temp.u('9' || i))), 'decide pela equipe e nao pelos outros: ' || split_part(c, '(', 1))
  FROM (VALUES ('10', 'aprovar_despesa(%L)'), ('10', 'rejeitar_despesa(%L, ''motivo'')'), ('14', 'programacao_ferias_aprovar_gestor(%L)'), ('14', 'programacao_ferias_mover(%L, 4, NULL)'),
               ('14', 'programacao_ferias_rejeitar(%L, ''motivo da recusa'')'), ('16', 'medida_aprovar(%L, ''x'')'), ('16', 'medida_rejeitar(%L, ''motivo da recusa'')'), ('12', 'corrigir_batida_ponto(%L, ''motivo certo'', NULL, ''saida'')')) x(i, c);
SELECT pg_temp.espera(pg_temp.responde(format(c, pg_temp.u('c4'))) AND NOT pg_temp.responde(format(c, pg_temp.u('c9'))), 'consulta a equipe e nao os outros: ' || split_part(c, '(', 1))
  FROM unnest(ARRAY['get_colaborador_banco_horas(%L)', 'colaborador_usa_relogio_por_id(%L)']) c;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.espera((SELECT count(*) = 4 AND count(*) FILTER (WHERE status::text = 'afastado') = 1 FROM colaboradores_publicos) AND (SELECT count(*) = 2 FROM despesas) AND (SELECT count(*) = 2 FROM registros_ponto) AND (SELECT count(*) = 2 FROM ferias_programacao)
  AND (SELECT count(*) = 2 FROM storage.objects WHERE bucket_id = 'comprovantes-despesas') AND pg_temp.responde(format('aprovar_despesa(%L)', pg_temp.u('910'))), 've e decide por todos');
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.espera((SELECT array_agg(id) = ARRAY[pg_temp.u('c4')] FROM colaboradores_publicos) AND (SELECT count(*) = 1 FROM despesas) AND (SELECT count(*) = 1 FROM registros_ponto)
  AND NOT pg_temp.responde(format('aprovar_despesa(%L)', pg_temp.u('410'))), 'continua so com o que e dele, sem aprovar');
RESET ROLE;
