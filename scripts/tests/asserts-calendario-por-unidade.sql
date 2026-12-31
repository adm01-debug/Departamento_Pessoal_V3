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
  ('2027-01-20', NULL, NULL, false), ('2027-01-25', NULL, NULL, false), ('2027-01-25', 'SP', 'SAO PAULO', false), ('2027-01-25', 'SP', 'Sao Paulo', false), ('2027-01-20', 'GO', 'rio verde', false), ('2027-04-21', 'GO', 'Rio Verde', false), ('2027-01-21', 'GO', 'Rio Verde', true)) x(d, u, c, e);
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
-- so o gatilho de inicio de ferias, numa copia vazia da tabela
CREATE TEMP TABLE ferias_teste (LIKE public.ferias INCLUDING DEFAULTS); ALTER TABLE ferias_teste ALTER periodo_aquisitivo_id DROP NOT NULL, ALTER data_fim DROP NOT NULL, ALTER dias_gozo DROP NOT NULL, ALTER salario_base DROP NOT NULL, ALTER valor_ferias DROP NOT NULL, ALTER valor_terco DROP NOT NULL, ALTER valor_total DROP NOT NULL, ALTER valor_liquido DROP NOT NULL;
CREATE TRIGGER t BEFORE INSERT ON ferias_teste FOR EACH ROW EXECUTE FUNCTION public.trg_ferias_validar_inicio();
CREATE FUNCTION pg_temp.ferias(c text, d date) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.tenta(format('INSERT INTO pg_temp.ferias_teste(colaborador_id, empresa_id, data_inicio) VALUES (%L, ''00000000-0000-4000-8000-0000000000a1'', %L) RETURNING ''entrou''', '00000000-0000-4000-8000-0000000000' || c, d)) $$;

-- uma pessoa de cada unidade nas cinco datas: ferias comecando no feriado e na antevespera, e prazo de um dia util (10 horas) a partir das 8h
UPDATE public.departamentos SET uf = 'GO', cidade = 'Rio Verde' WHERE nome = 'Vendas';
INSERT INTO public.feriados(data, descricao, tipo, uf, cidade, empresa_id) VALUES ('2027-05-27', 'Corpus', 'municipal', 'SP', 'São Paulo', :a), ('2027-08-05', 'Aniversario RV', 'municipal', 'GO', 'Rio Verde', :a);
CREATE TEMP TABLE cinco AS SELECT x.d::date d, x.rv, x.sp FROM (VALUES ('2027-01-20', true, false), ('2027-01-25', false, true), ('2027-05-27', false, true), ('2027-07-09', false, true), ('2027-08-05', true, false)) x(d, rv, sp);
SELECT pg_temp.confere(format('ferias em %s: %s', d, p.lugar), (pg_temp.ferias(p.c, d) ~ 'feriado') = p.para AND (p.para OR pg_temp.ferias(p.c, d) = 'entrou' OR pg_temp.ferias(p.c, d) ~ 'DSR'), pg_temp.ferias(p.c, d))
  FROM cinco, LATERAL (VALUES ('Rio Verde', 'c4', rv), ('São Paulo', 'c9', sp)) p(lugar, c, para);
SELECT pg_temp.confere(format('prazo de um dia util em %s: %s', d, p.lugar), ((public.calendario_somar_horas_uteis(:a, (d + time '08:00') AT TIME ZONE 'America/Sao_Paulo', 10, p_uf => l.uf, p_cidade => l.cidade) AT TIME ZONE 'America/Sao_Paulo')::date > d) = p.para)
  FROM cinco, LATERAL (VALUES ('Rio Verde', 'c4', rv), ('São Paulo', 'c9', sp)) p(lugar, c, para), public.local_do_colaborador(('00000000-0000-4000-8000-0000000000' || p.c)::uuid) l;

-- sem dizer a cidade, a resposta e a de antes: os feriados novos de Rio Verde nao entram
UPDATE public.empresas SET prazo_uf = 'SP', prazo_cidade = 'São Paulo' WHERE id = :a;
SELECT pg_temp.confere('sem cidade: ' || d, public.calendario_eh_dia_util(:a, d::date) = e) FROM (VALUES ('2027-01-20', true), ('2027-08-05', true), ('2027-01-25', false), ('2027-05-27', false), ('2027-07-09', false), ('2027-02-09', false)) x(d, e);
SELECT pg_temp.confere('sem cidade: 60 horas uteis de 18 a 26/01, como antes', public.calendario_horas_uteis_entre(:a, '2027-01-18 08:00-03', '2027-01-26 18:00-03') = 60, public.calendario_horas_uteis_entre(:a, '2027-01-18 08:00-03', '2027-01-26 18:00-03')::text);
SELECT pg_temp.confere('sem cidade: ferias em 18/01 aceitas, como antes', (SELECT ok FROM public.eh_dia_valido_inicio_ferias(:a, '2027-01-18')));
SELECT pg_temp.confere('sem cidade: a lista nao traz Rio Verde', count(*) = 0) FROM public.calendario_feriados(:a, '2027-01-01', '2027-12-31') WHERE cidade = 'Rio Verde';
SELECT pg_temp.confere('com cidade, Rio Verde continua com os dela', NOT public.calendario_eh_dia_util(:a, '2027-01-20', 'GO', 'Rio Verde') AND public.calendario_eh_dia_util(:a, '2027-01-25', 'GO', 'Rio Verde'));

-- quem esta sem cidade aparece para o RH
UPDATE public.empresas SET cidade = NULL WHERE id = :a; UPDATE public.departamentos SET uf = NULL, cidade = NULL WHERE nome = 'Vendas';
SELECT pg_temp.confere('sem cidade entra na lista do RH, com cidade nao', string_agg(right(colaborador_id::text, 2), ' ' ORDER BY colaborador_id) = 'c3 c4', string_agg(right(colaborador_id::text, 2), ' ')) FROM public.vw_colaboradores_situacao_cadastro WHERE 'cidade_do_departamento' = ANY (falta_completar) AND empresa_id = :a;
UPDATE public.departamentos SET cidade = 'Sao Paolo' WHERE nome = 'Gravacao';
SELECT pg_temp.confere('cidade escrita errado tambem entra na lista', 'cidade_do_departamento' = ANY (falta_completar)) FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id = '00000000-0000-4000-8000-0000000000c9';
UPDATE public.departamentos SET cidade = 'Sao Paulo' WHERE nome = 'Gravacao';
SELECT pg_temp.confere('sem acento nao entra', NOT 'cidade_do_departamento' = ANY (falta_completar)) FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id = '00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('e no aviso da semana, sem nome', public.avisar_rh_cadastro_pendente() >= 1);
SELECT pg_temp.confere('com o numero de pessoas', bool_or(mensagem ~ '2 pessoa\(s\) sem cidade no departamento, ou com cidade sem feriado') AND NOT bool_or(mensagem ~ 'Ficticio'), string_agg(mensagem, ' | ')) FROM public.notificacoes WHERE entidade_tipo = 'cadastro_pendente';
UPDATE public.empresas SET cidade = 'Rio Verde' WHERE id = :a;

SELECT pg_temp.confere('municipal sem cidade e recusado', pg_temp.tenta('INSERT INTO public.feriados(data, descricao, tipo) VALUES (''2027-03-01'', ''x'', ''municipal'')') ~ 'feriados_lugar_chk');
SELECT pg_temp.confere('estadual sem estado e recusado', pg_temp.tenta('INSERT INTO public.feriados(data, descricao, tipo, cidade) VALUES (''2027-03-01'', ''x'', ''estadual'', ''Goias'')') ~ 'feriados_lugar_chk');
SELECT pg_temp.confere('carnaval em uma cidade so', pg_temp.tenta('INSERT INTO public.feriados(data, descricao, tipo, uf, cidade, empresa_id) VALUES (''2027-02-10'', ''Cinzas'', ''facultativo'', ''GO'', ''Rio Verde'', ''00000000-0000-4000-8000-0000000000a1'') RETURNING 1') = '1');

-- alterar feriado grava e avisa os outros sistemas, inclusive ao voltar para o valor antigo
-- sem destino ligado, o kit guarda o aviso em evento_publicacao_falha
CREATE TEMP VIEW avisos AS SELECT tipo, chave_unica chave, dados FROM public.outbox UNION ALL SELECT tipo, chave_negocio, dados FROM public.evento_publicacao_falha;
CREATE TEMP TABLE antes AS SELECT count(*) n FROM avisos WHERE tipo = 'calendario.feriado.alterado';
UPDATE public.feriados SET descricao = 'Carnaval A' WHERE descricao = 'Carnaval';
UPDATE public.feriados SET descricao = 'Carnaval' WHERE descricao = 'Carnaval A';
UPDATE public.feriados SET descricao = 'Carnaval A' WHERE descricao = 'Carnaval';
UPDATE public.feriados SET descricao = descricao;
SELECT pg_temp.confere('cada alteracao de feriado vira um aviso, e nada mudou nao avisa', count(*) - (SELECT n FROM antes) = 3, (count(*) - (SELECT n FROM antes))::text) FROM avisos WHERE tipo = 'calendario.feriado.alterado';
SELECT pg_temp.confere('feriado novo de uma cidade avisa com o lugar', count(*) = 1) FROM avisos WHERE tipo = 'calendario.feriado.criado' AND dados ->> 'cidade' = 'Rio Verde' AND dados ->> 'descricao' = 'Cinzas';
