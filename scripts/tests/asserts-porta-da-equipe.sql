-- Provas da 20261229122000: o gestor le e decide so pela porta da equipe. Dados ficticios da ensaio-semente.sql; roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
SET LOCAL client_min_messages = error;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
CREATE FUNCTION pg_temp.eu(n text) RETURNS void LANGUAGE plpgsql AS $$ BEGIN PERFORM set_config('request.jwt.claims', json_build_object('sub', pg_temp.u(n), 'role', 'authenticated')::text, true); END $$;
CREATE FUNCTION pg_temp.confere(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
-- roda o comando e desfaz: numero de linhas, ou -1 se a regra recusou
CREATE FUNCTION pg_temp.linhas(_sql text) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE n integer; BEGIN
  BEGIN EXECUTE _sql; GET DIAGNOSTICS n = ROW_COUNT; RAISE EXCEPTION USING ERRCODE = 'P0098', MESSAGE = n::text;
  EXCEPTION WHEN SQLSTATE 'P0098' THEN RETURN SQLERRM::integer; WHEN insufficient_privilege OR invalid_parameter_value THEN RETURN -1; END;
END $$;

-- 3 = gestor de outro setor; 6 = gestor direto de Dora (d1); Eva (d2) nao tem gestor no cadastro
SET LOCAL session_replication_role = replica;
INSERT INTO auth.users(id, email) VALUES (pg_temp.u('6'), 'gestor6@teste.invalid');
INSERT INTO user_roles(user_id, role) VALUES (pg_temp.u('6'), 'gestor');
INSERT INTO user_empresas(user_id, empresa_id) VALUES (pg_temp.u('6'), pg_temp.u('a1'));
INSERT INTO colaboradores(id, empresa_id, user_id, nome_completo, cpf, nome_mae, data_admissao, cargo, departamento, salario_base, status, supervisor_id) VALUES
  (pg_temp.u('d6'), pg_temp.u('a1'), pg_temp.u('6'), 'Gestor Direto', '88888888888', 'Mae', '2020-01-01', 'Gerente', 'Compras', 9000, 'ativo', NULL),
  (pg_temp.u('d1'), pg_temp.u('a1'), NULL, 'Dora Ficticia', '44444444444', 'Mae', '2023-10-01', 'Vendedor', 'Compras', 3000, 'ativo', pg_temp.u('d6')),
  (pg_temp.u('d2'), pg_temp.u('a1'), NULL, 'Eva Ficticia', '55555555555', 'Mae', '2023-10-01', 'Vendedor', 'Compras', 3000, 'ativo', NULL);
INSERT INTO ferias_programacao(id, empresa_id, colaborador_id, ano, mes_previsto, dias_previstos, data_inicio_prevista, data_fim_prevista, status)
SELECT pg_temp.u(i), pg_temp.u('a1'), pg_temp.u(p), 2027, m, 20, NULL, NULL, s::programacao_ferias_status
  FROM (VALUES ('f1', 'd1', 3, 'sugerido_gestor'), ('f2', 'd1', 7, 'aprovado_gestor'), ('f3', 'd2', 3, 'sugerido_gestor'), ('f4', 'd6', 3, 'sugerido_gestor'), ('f5', 'd1', 9, 'rascunho')) x(i, p, m, s);
INSERT INTO solicitacoes_ajuste_ponto(id, colaborador_id, empresa_id, data_ponto, hora_original, hora_sugerida, tipo_ponto, motivo, status, rascunho)
SELECT pg_temp.u(i), pg_temp.u(p), pg_temp.u('a1'), '2026-12-10', NULL, h::time, 'entrada', 'consulta medica', 'pendente', r
  FROM (VALUES ('e1', 'd1', '08:00', false), ('e2', 'd2', '08:00', false), ('e3', 'd1', '09:00', true), ('e4', 'd1', '10:00', false)) x(i, p, h, r);
INSERT INTO solicitacoes_hora_extra(id, empresa_id, colaborador_id, data, horas_solicitadas, motivo, status)
SELECT pg_temp.u(i), pg_temp.u('a1'), pg_temp.u(p), '2026-12-11', 1.50, 'cobrir quem esta de atestado', 'pendente' FROM (VALUES ('71', 'd1'), ('72', 'd2'), ('73', 'd6'), ('74', 'd1')) x(i, p);
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SELECT 'papel: gestor direto'; SELECT pg_temp.eu('6') \g /dev/null
SELECT pg_temp.confere((SELECT array_agg(nome_completo ORDER BY nome_completo) = ARRAY['Dora Ficticia', 'Gestor Direto'] FROM colaboradores_publicos) AND (SELECT count(*) = 2 FROM colaboradores_visiveis()), 'lista de pessoas: a equipe dele e ele mesmo');
SELECT pg_temp.confere((SELECT array_agg(tipo || ' | ' || nome_completo || ' | ' || detalhe ORDER BY tipo, detalhe) = ARRAY[
  'ajuste_ponto | Dora Ficticia | entrada: incluir 08:00', 'ajuste_ponto | Dora Ficticia | entrada: incluir 10:00', 'hora_extra | Dora Ficticia | 1,5 h', 'hora_extra | Dora Ficticia | 1,5 h',
  'programacao_ferias | Dora Ficticia | 20 dias em 03/2027', 'programacao_ferias | Dora Ficticia | 20 dias em 09/2027'] FROM pedidos_da_equipe()), 've o que espera por ele, so de quem responde a ele');
SELECT pg_temp.confere((SELECT count(*) = 0 FROM pedidos_da_equipe() p WHERE p::text ~* 'medica|atestado'), 'o motivo escrito pela pessoa nao aparece');
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, true)', t, pg_temp.u(i))) = 1, 'aprova ' || t) FROM (VALUES ('programacao_ferias', 'f1'), ('ajuste_ponto', 'e1'), ('hora_extra', '71')) x(t, i);
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, false, %L)', t, pg_temp.u(i), 'Semana do inventario')) = 1
  AND pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, false, %L)', t, pg_temp.u(i), 'curto')) = -1
  AND pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, NULL)', t, pg_temp.u(i))) = -1, 'recusa so com motivo: ' || t) FROM (VALUES ('programacao_ferias', 'f5'), ('ajuste_ponto', 'e4'), ('hora_extra', '74')) x(t, i);
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, true)', t, pg_temp.u(i))) = -1, 'nao decide: ' || m) FROM (VALUES
  ('programacao_ferias', 'f3', 'de quem nao tem gestor'), ('programacao_ferias', 'f4', 'a propria'), ('programacao_ferias', 'f2', 'a etapa do RH'), ('ajuste_ponto', 'e2', 'ajuste de quem nao tem gestor'),
  ('ajuste_ponto', 'e3', 'ajuste em rascunho'), ('hora_extra', '72', 'hora extra de quem nao tem gestor'), ('hora_extra', '73', 'a propria hora extra'), ('hora_extra', '999', 'pedido que nao existe'), ('outro', '71', 'tipo que nao existe')) x(t, i, m);
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT programacao_ferias_mover(%L, 5)', pg_temp.u('f1'))) = 1 AND pg_temp.linhas(format('SELECT programacao_ferias_mover(%L, 5)', pg_temp.u('f2'))) = -1
  AND pg_temp.linhas(format('SELECT programacao_ferias_rejeitar(%L, %L)', pg_temp.u('f2'), 'x')) = -1 AND pg_temp.linhas(format('SELECT programacao_ferias_aprovar_rh(%L)', pg_temp.u('f2'))) = -1, 'depois da etapa dele, a programacao e do RH');
SELECT decidir_pedido_da_equipe('programacao_ferias', pg_temp.u('f1'), true) \g /dev/null
SELECT decidir_pedido_da_equipe('hora_extra', pg_temp.u('74'), false, 'Semana do inventario') \g /dev/null
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, false, %L)', 'programacao_ferias', pg_temp.u('f1'), 'mudei de ideia agora')) = -1, 'nao decide duas vezes');

SELECT 'papel: gestor de outro setor'; SELECT pg_temp.eu('3') \g /dev/null
SELECT pg_temp.confere((SELECT count(*) = 0 FROM colaboradores_publicos WHERE departamento = 'Compras') AND (SELECT count(*) = 0 FROM colaboradores_visiveis() WHERE departamento = 'Compras') AND (SELECT count(*) = 0 FROM v_colaboradores_pii_projetada WHERE departamento = 'Compras')
  AND (SELECT count(*) = 3 FROM colaboradores_publicos), 'lista de pessoas: ninguem deste setor, so a equipe dele e ele mesmo');
SELECT pg_temp.confere((SELECT count(*) = 0 FROM pedidos_da_equipe() WHERE nome_completo NOT IN ('Comum Ficticio', 'Outro Ficticio')), 'nao ve pedido de outra equipe');
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT decidir_pedido_da_equipe(%L, %L, true)', t, pg_temp.u(i))) = -1, 'nao decide por outra equipe: ' || t) FROM (VALUES ('programacao_ferias', 'f5'), ('ajuste_ponto', 'e1'), ('hora_extra', '71')) x(t, i);
SELECT pg_temp.confere(pg_temp.linhas(format('SELECT programacao_ferias_aprovar_gestor(%L)', pg_temp.u('f5'))) = -1 AND pg_temp.linhas(format('SELECT programacao_ferias_rejeitar(%L, %L)', pg_temp.u('f5'), 'x')) = -1
  AND pg_temp.linhas(format('SELECT programacao_ferias_mover(%L, 5)', pg_temp.u('f5'))) = -1, 'nem pelas funcoes antigas da programacao');

RESET ROLE;
SELECT pg_temp.confere((SELECT status = 'aprovado_gestor' AND aprovado_gestor_por = pg_temp.u('6') AND aprovado_rh_por IS NULL FROM ferias_programacao WHERE id = pg_temp.u('f1'))
  AND (SELECT status = 'rejeitada' AND aprovado_por = pg_temp.u('6') AND observacoes_aprovador = 'Semana do inventario' FROM solicitacoes_hora_extra WHERE id = pg_temp.u('74')), 'a decisao fica em nome dele, e a etapa do RH continua vazia');

-- toda tabela com a pessoa na linha recebe uma linha de Dora; o gestor so pode ler as desta lista, que nao dizem motivo, tipo nem etapa de ausencia ou ponto
CREATE TEMP TABLE cheia(t text, coluna text, entrou boolean); GRANT ALL ON cheia TO public;
SET LOCAL session_replication_role = replica;
DO $$
DECLARE r record; c record; v_cols text; v_vals text; v text; con record;
BEGIN
  FOR r IN SELECT DISTINCT ON (k.oid) k.oid, k.relname, a.attname FROM pg_class k JOIN pg_attribute a ON a.attrelid = k.oid AND a.attname IN ('colaborador_id', 'funcionario_id', 'employee_id') AND NOT a.attisdropped
            WHERE k.relnamespace = 'public'::regnamespace AND k.relkind IN ('r', 'p') AND NOT k.relispartition LOOP
    FOR con IN SELECT conname FROM pg_constraint WHERE conrelid = r.oid AND contype = 'c' LOOP EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', r.relname, con.conname); END LOOP;
    v_cols := ''; v_vals := '';
    FOR c IN SELECT a.attname n, format_type(a.atttypid, a.atttypmod) t, a.attnotnull nn, a.atthasdef d, a.attgenerated g, a.attidentity i, y.typtype tt
               FROM pg_attribute a JOIN pg_type y ON y.oid = a.atttypid WHERE a.attrelid = r.oid AND a.attnum > 0 AND NOT a.attisdropped LOOP
      CONTINUE WHEN c.g <> '' OR c.i <> '';
      IF c.n IN ('colaborador_id', 'funcionario_id', 'employee_id') THEN v := format('%L::text::%s', pg_temp.u('d1'), c.t);
      ELSIF c.n = 'empresa_id' THEN v := format('%L::text::%s', pg_temp.u('a1'), c.t);
      ELSIF c.nn AND NOT c.d THEN
        v := CASE WHEN c.t = 'uuid' THEN 'gen_random_uuid()' WHEN c.t = 'date' THEN 'CURRENT_DATE' WHEN c.t LIKE 'time%' THEN 'now()::' || c.t WHEN c.t IN ('json', 'jsonb') THEN '''{}''::' || c.t
                  WHEN c.t = 'boolean' THEN 'false' WHEN c.t LIKE '%[]' THEN '''{}''::' || c.t WHEN c.tt = 'e' THEN format('(enum_range(NULL::%s))[1]', c.t) WHEN c.t LIKE 'interval%' THEN '''1 hour''::interval'
                  WHEN c.t ~ '^(integer|bigint|smallint|numeric|double|real)' THEN '1' ELSE format('left(md5(random()::text), 5)::%s', c.t) END;
      ELSE CONTINUE; END IF;
      v_cols := v_cols || ',' || quote_ident(c.n); v_vals := v_vals || ',' || v;
    END LOOP;
    BEGIN EXECUTE format('INSERT INTO public.%I(%s) VALUES (%s)', r.relname, substr(v_cols, 2), substr(v_vals, 2)); INSERT INTO cheia VALUES (r.relname, r.attname, true);
    EXCEPTION WHEN OTHERS THEN INSERT INTO cheia VALUES (r.relname, r.attname, false); END;
  END LOOP;
END $$;
SET LOCAL session_replication_role = origin;
SELECT pg_temp.confere((SELECT count(*) > 100 AND bool_and(entrou) FROM cheia), 'toda tabela com pessoa recebeu uma linha de Dora: ' || (SELECT count(*) FROM cheia));
CREATE FUNCTION pg_temp.le(n text) RETURNS text[] LANGUAGE plpgsql AS $$
DECLARE r record; k bigint; v text[] := '{}'; BEGIN
  PERFORM pg_temp.eu(n);
  FOR r IN SELECT * FROM cheia ORDER BY t LOOP
    BEGIN EXECUTE format('SELECT count(*) FROM public.%I WHERE %I::text = %L', r.t, r.coluna, pg_temp.u('d1')) INTO k; EXCEPTION WHEN insufficient_privilege THEN k := 0; END;
    IF k > 0 THEN v := v || r.t; END IF;
  END LOOP; RETURN v; END $$;
SET LOCAL ROLE authenticated;
SELECT pg_temp.confere(NOT EXISTS (SELECT 1 FROM unnest(pg_temp.le(n)) t WHERE t <> ALL (ARRAY['colaborador_lotacoes', 'despesas', 'epis_entregas', 'epis_fichas', 'feedbacks_360_aprovacoes_gestor', 'feedbacks_360_consolidacoes',
  'formacoes_academicas', 'inscricoes_cursos', 'lgpd_consentimentos', 'lotacoes', 'metas_okrs', 'onboarding_colaborador', 'pdi_plano_desenvolvimento', 'pdis', 'periodos_experiencia', 'sst_exposicao_riscos', 'sst_ordens_servico',
  'transferencias', 'treinamento_certificados', 'treinamento_participantes'])), 'so le direto o que esta na lista: ' || m) FROM (VALUES ('6', 'gestor direto'), ('3', 'gestor de outro setor')) x(n, m);
SELECT pg_temp.eu(n) IS NULL, pg_temp.confere((SELECT count(*) = 6 FROM colaboradores_publicos), 'lista de pessoas: a empresa inteira, conta ' || n) FROM unnest(ARRAY['1', '2']) n;
SELECT pg_temp.confere(ARRAY['ferias', 'ferias_programacao', 'afastamentos', 'sst_incidentes', 'faltas', 'registros_ponto', 'batidas_ponto', 'solicitacoes_ajuste_ponto', 'anotacoes_colaborador'] <@ pg_temp.le('2'), 'RH continua lendo tudo');
SELECT pg_temp.eu(n) IS NULL, pg_temp.confere((SELECT count(*) = 0 FROM unnest(ARRAY['ferias_programacao', 'ferias_solicitacoes', 'periodos_aquisitivos', 'sst_incidentes', 'anotacoes_colaborador', 'documentos_assinatura', 'escalas_trabalho',
    'registros_ponto', 'batidas_ponto', 'banco_horas', 'controle_acesso', 'ajustes_ponto', 'solicitacoes_ajuste_ponto', 'solicitacoes_hora_extra', 'ferias', 'afastamentos', 'faltas']) t
   WHERE pg_temp.linhas(format('UPDATE public.%I SET colaborador_id = colaborador_id', t)) > 0 OR pg_temp.linhas(format('DELETE FROM public.%I', t)) > 0), 'nao altera nem apaga nada direto: gestor ' || n) FROM unnest(ARRAY['6', '3']) n;
SELECT pg_temp.eu('6') \g /dev/null
SELECT pg_temp.confere(pg_temp.linhas(format('INSERT INTO ferias_programacao(empresa_id, colaborador_id, ano, mes_previsto, dias_previstos, status) VALUES (%L, %L, 2027, 5, 10, %L)', pg_temp.u('a1'), pg_temp.u(p), s)) = -1, 'nao inclui programacao direto: ' || s)
  FROM (VALUES ('d1', 'aprovado_rh'), ('d1', 'rascunho'), ('d6', 'aprovado_rh')) x(p, s);
RESET ROLE;
