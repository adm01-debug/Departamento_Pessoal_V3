-- Provas da 20261228130000, com pessoas e datas ficticias (ensaio-semente.sql). Roda em BEGIN..ROLLBACK.
CREATE FUNCTION pg_temp.confere(nome text, passou boolean, detalhe text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN passou IS TRUE THEN 'ok: ' || nome ELSE 'FALHOU: ' || nome || ' -> ' || coalesce(detalhe, 'nulo') END $$;
CREATE FUNCTION pg_temp.tenta(cmd text) RETURNS text LANGUAGE plpgsql AS $$ DECLARE r text; BEGIN EXECUTE cmd INTO r; RETURN coalesce(r, 'feito'); EXCEPTION WHEN OTHERS THEN RETURN 'erro: ' || SQLERRM; END $$;
\set a '\'00000000-0000-4000-8000-0000000000a1\''
SET LOCAL session_replication_role = replica;
DELETE FROM public.feriados;
INSERT INTO public.feriados(data, descricao, tipo, uf, cidade, empresa_id) VALUES
  ('2027-01-20', 'Padroeiro', 'municipal', 'GO', 'Rio Verde', :a), ('2027-01-25', 'Aniversario SP', 'municipal', 'SP', 'São Paulo', :a),
  ('2027-07-09', 'Data magna', 'estadual', 'SP', NULL, :a), ('2027-02-09', 'Carnaval', 'facultativo', NULL, NULL, :a);
DELETE FROM public.departamentos WHERE empresa_id = :a;
INSERT INTO public.departamentos(nome, empresa_id, uf, cidade) VALUES ('Vendas', :a, 'GO', 'Rio Verde'), ('Gravacao', :a, 'SP', 'São Paulo');
UPDATE public.colaboradores SET departamento = 'gravacao ' WHERE id = '00000000-0000-4000-8000-0000000000c9';
UPDATE public.empresas SET uf = 'GO', cidade = 'Rio Verde' WHERE id = :a;
SET LOCAL session_replication_role = origin;

SELECT pg_temp.confere('dia util por lugar: ' || d || ' ' || coalesce(c, 'sem lugar'), public.calendario_eh_dia_util(:a, d::date, u, c) = e) FROM (VALUES
  ('2027-01-20', 'GO', 'Rio Verde', false), ('2027-01-20', 'SP', 'São Paulo', true), ('2027-01-25', 'GO', 'Rio Verde', true), ('2027-01-25', 'SP', 'são paulo ', false),
  ('2027-07-09', 'GO', 'Rio Verde', true), ('2027-07-09', 'SP', 'São Paulo', false), ('2027-02-09', 'GO', 'Rio Verde', false), ('2027-02-09', 'SP', 'São Paulo', false),
  ('2027-01-20', NULL, NULL, false), ('2027-01-25', NULL, NULL, false), ('2027-04-21', 'GO', 'Rio Verde', false), ('2027-01-21', 'GO', 'Rio Verde', true)) x(d, u, c, e);
SELECT pg_temp.confere('chamada antiga, sem lugar, continua valendo', NOT public.calendario_eh_dia_util(:a, '2027-07-09') AND (SELECT count(*) = 5 FROM public.calendario_feriados(:a, '2027-01-01', '2027-07-31') WHERE origem = 'cadastro' OR data = '2027-01-01'),
  (SELECT string_agg(data::text || origem, ' ') FROM public.calendario_feriados(:a, '2027-01-01', '2027-07-31')));
SELECT pg_temp.confere('lista de Rio Verde', r = '2027-01-01 2027-01-20 2027-02-09 2027-04-21 2027-05-01', r) FROM (SELECT string_agg(data::text, ' ' ORDER BY data) r FROM public.calendario_feriados(:a, '2027-01-01', '2027-07-31', 'GO', 'Rio Verde')) t;
SELECT pg_temp.confere('prazo de 10 horas uteis a partir de sexta 22/01: Rio Verde termina na segunda', public.calendario_somar_horas_uteis(:a, '2027-01-22 17:00-03', 10, p_uf => 'GO', p_cidade => 'Rio Verde') = '2027-01-25 17:00-03');
SELECT pg_temp.confere('e em Sao Paulo na terca', public.calendario_somar_horas_uteis(:a, '2027-01-22 17:00-03', 10, p_uf => 'SP', p_cidade => 'São Paulo') = '2027-01-26 17:00-03');
SELECT pg_temp.confere('horas entre, ida e volta', public.calendario_horas_uteis_entre(:a, '2027-01-22 08:00-03', '2027-01-26 18:00-03', p_uf => 'GO', p_cidade => 'Rio Verde') = 30
  AND public.calendario_horas_uteis_entre(:a, '2027-01-26 18:00-03', '2027-01-22 08:00-03', p_uf => 'SP', p_cidade => 'São Paulo') = -20);

SELECT pg_temp.confere('lugar da pessoa pelo departamento', r = 'GO/Rio Verde SP/São Paulo', r) FROM (SELECT string_agg(l.uf || '/' || l.cidade, ' ' ORDER BY p.o) r FROM (VALUES (1, '00000000-0000-4000-8000-0000000000c4'::uuid), (2, '00000000-0000-4000-8000-0000000000c9')) p(o, id), public.local_do_colaborador(p.id) l) t;
UPDATE public.departamentos SET uf = NULL, cidade = NULL WHERE nome = 'Vendas';
SELECT pg_temp.confere('sem lugar no departamento, vale o da empresa', uf || cidade = 'GORio Verde', uf || cidade) FROM public.local_do_colaborador('00000000-0000-4000-8000-0000000000c4');

SELECT pg_temp.confere('ferias em Rio Verde podem comecar na vespera do feriado de Sao Paulo', (SELECT ok FROM public.eh_dia_valido_inicio_ferias(:a, '2027-07-08', 'GO', 'Rio Verde')) AND NOT (SELECT ok FROM public.eh_dia_valido_inicio_ferias(:a, '2027-07-08', 'SP', 'São Paulo')) AND NOT (SELECT ok FROM public.eh_dia_valido_inicio_ferias(:a, '2027-07-08')));
CREATE FUNCTION pg_temp.ferias(c text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.tenta(format('INSERT INTO public.ferias(colaborador_id, empresa_id, data_inicio, data_fim, dias_gozados) VALUES (%L, ''00000000-0000-4000-8000-0000000000a1'', ''2027-07-06'', ''2027-08-04'', 30) RETURNING 1', '00000000-0000-4000-8000-0000000000' || c)) $$;
SELECT pg_temp.confere('gravar ferias usa o lugar da pessoa', NOT r ~ 'feriado', r) FROM (SELECT pg_temp.ferias('c4') r) t;
UPDATE public.feriados SET data = '2027-07-07' WHERE descricao = 'Data magna';
SELECT pg_temp.confere('e em Sao Paulo e recusado perto do feriado de la', r ~ 'feriado', r) FROM (SELECT pg_temp.ferias('c9') r) t;

SELECT pg_temp.confere('municipal sem cidade e recusado', pg_temp.tenta('INSERT INTO public.feriados(data, descricao, tipo) VALUES (''2027-03-01'', ''x'', ''municipal'')') ~ 'feriados_lugar_chk');
SELECT pg_temp.confere('estadual sem estado e recusado', pg_temp.tenta('INSERT INTO public.feriados(data, descricao, tipo, cidade) VALUES (''2027-03-01'', ''x'', ''estadual'', ''Goias'')') ~ 'feriados_lugar_chk');
SELECT pg_temp.confere('carnaval em uma cidade so', pg_temp.tenta('INSERT INTO public.feriados(data, descricao, tipo, uf, cidade, empresa_id) VALUES (''2027-02-10'', ''Cinzas'', ''facultativo'', ''GO'', ''Rio Verde'', ''00000000-0000-4000-8000-0000000000a1'') RETURNING 1') = '1');
