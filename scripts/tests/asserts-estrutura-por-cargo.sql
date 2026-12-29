-- Provas da 20261228100000 por papel, com pessoas e cargos ficticios (ensaio-semente.sql). Roda em BEGIN..ROLLBACK.
-- Usuarios da semente: 1 admin, 2 RH, 3 gestor, 4 comum, 5 RH da empresa B.
CREATE FUNCTION pg_temp.confere(nome text, passou boolean, detalhe text DEFAULT NULL) RETURNS text LANGUAGE sql AS
$$ SELECT CASE WHEN passou IS TRUE THEN 'ok: ' || nome ELSE 'FALHOU: ' || nome || ' -> ' || coalesce(detalhe, 'nulo') END $$;
CREATE FUNCTION pg_temp.tenta(n text, cmd text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-4000-8000-00000000000' || n, 'role', 'authenticated')::text, true);
  SET LOCAL ROLE authenticated;
  EXECUTE cmd INTO r;
  RESET ROLE; PERFORM set_config('request.jwt.claims', '', true); RETURN coalesce(r, 'feito');
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM set_config('request.jwt.claims', '', true); RETURN 'erro: ' || SQLERRM; END $$;
CREATE FUNCTION pg_temp.chefe(d text) RETURNS text LANGUAGE sql AS $$
  SELECT right(responsavel_id::text, 2) FROM public.departamentos WHERE nome = d AND empresa_id = '00000000-0000-4000-8000-0000000000a1' AND ativo $$;
CREATE TEMP TABLE lista AS SELECT '{
  "cargos": [
    {"nome": "Direcao Teste", "substituicao": "juntos", "substitutos": ["Analista Teste", "Tecnologia Teste"]},
    {"nome": "Analista Teste", "vinculo": "clt"}, {"nome": "Tecnologia Teste", "vinculo": "clt", "substitutos": ["Analista Teste"]},
    {"nome": "Vendedor", "vinculo": "representante"}],
  "departamentos": [{"nome": "Direcao Geral Teste", "uf": "GO", "cidade": "Rio Verde", "chefe": "Direcao Teste"},
    {"nome": "Vendas", "pai": "Direcao Geral Teste", "uf": "GO", "cidade": "Rio Verde", "chefe": "Direcao Teste"},
    {"nome": "Sistemas Teste", "pai": "Direcao Geral Teste", "uf": "SP", "cidade": "São Paulo", "chefe": "Tecnologia Teste"}, {"nome": "Sem Chefe Teste"}],
  "de_para": [{"origem": "bitrix", "nome": "TI - Antigo", "departamento": "Sistemas Teste"}]}'::jsonb AS j;
GRANT SELECT ON lista TO authenticated;
SET LOCAL session_replication_role = replica;
DELETE FROM public.departamentos WHERE empresa_id = '00000000-0000-4000-8000-0000000000a1';
INSERT INTO public.departamentos(nome, empresa_id) VALUES ('Exemplo Vazio', '00000000-0000-4000-8000-0000000000a1'), ('vendas', '00000000-0000-4000-8000-0000000000a1');
INSERT INTO public.cargos(nome, empresa_id) SELECT n, '00000000-0000-4000-8000-0000000000a1' FROM unnest(ARRAY['Cargo Exemplo', 'Gerente']) n
 WHERE NOT EXISTS (SELECT 1 FROM public.cargos k WHERE k.nome = n AND k.empresa_id = '00000000-0000-4000-8000-0000000000a1');
SET LOCAL session_replication_role = origin;

-- carga: papel, ensaio, problemas, gravar, repetir
SELECT pg_temp.confere('carga: usuario ' || n || ' nao carrega', r ~ 'Só o RH', r) FROM (SELECT n, pg_temp.tenta(n, 'SELECT public.estrutura_carregar(''00000000-0000-4000-8000-0000000000a1'', (SELECT j FROM lista), true)') r FROM unnest(ARRAY['3', '4', '5']) n) t;
CREATE TEMP TABLE ensaio AS SELECT pg_temp.tenta('2', 'SELECT public.estrutura_carregar(''00000000-0000-4000-8000-0000000000a1'', (SELECT j FROM lista))') AS r;
SELECT pg_temp.confere('carga: ensaio conta e nao grava', r::jsonb @> '{"gravado": false, "problemas": [], "departamentos_novos": 3, "departamentos_inativos": 1, "substitutos": 3, "de_para": 1, "sem_chefe": ["Sem Chefe Teste"]}' AND NOT EXISTS (SELECT 1 FROM public.departamentos WHERE nome = 'Sistemas Teste'), r) FROM ensaio;
SELECT pg_temp.confere('carga: ' || t, r ~ t, r) FROM (VALUES
  ('chefe_fora_da_lista', '{"cargos":[{"nome":"A"}],"departamentos":[{"nome":"D","chefe":"Z"}]}'), ('juntos_pede_dois', '{"cargos":[{"nome":"A","substituicao":"juntos","substitutos":["B"]},{"nome":"B"}],"departamentos":[{"nome":"D"}]}'),
  ('substituto_fora_da_lista', '{"cargos":[{"nome":"A","substitutos":["A"]}],"departamentos":[{"nome":"D"}]}'), ('vinculo_desconhecido', '{"cargos":[{"nome":"A","vinculo":"x"}],"departamentos":[{"nome":"D"}]}'),
  ('departamento_repetido', '{"cargos":[{"nome":"A"}],"departamentos":[{"nome":"D"},{"nome":"d "}]}'), ('pai_fora_da_lista', '{"cargos":[{"nome":"A"}],"departamentos":[{"nome":"D","pai":"D"}]}'),
  ('destino_desconhecido', '{"cargos":[{"nome":"A"}],"departamentos":[{"nome":"D"}],"comissao_destinos":{"clt":"banco"}}'),
  ('uf_invalida', '{"cargos":[{"nome":"A"}],"departamentos":[{"nome":"D","uf":"Goias"}]}'), ('lista_vazia', '{}'),
  ('de_para_fora_da_lista', '{"cargos":[{"nome":"A"}],"departamentos":[{"nome":"D"}],"de_para":[{"origem":"x","nome":"y"}]}')) x(t, j),
  LATERAL (SELECT pg_temp.tenta('2', format('SELECT public.estrutura_carregar(''00000000-0000-4000-8000-0000000000a1'', %L::jsonb, true)', j)) r) y;
CREATE TEMP TABLE carga AS SELECT pg_temp.tenta('2', 'SELECT public.estrutura_carregar(''00000000-0000-4000-8000-0000000000a1'', (SELECT j FROM lista), true)') AS r;
SELECT pg_temp.confere('carga: grava o mesmo que o ensaio contou', c.r::jsonb - 'gravado' = e.r::jsonb - 'gravado' AND (c.r::jsonb ->> 'gravado')::boolean, c.r) FROM carga c, ensaio e;
SELECT pg_temp.confere('carga: o que ja existia e aproveitado, sem duplicar', count(*) = 1 AND bool_and(ativo AND uf = 'GO' AND cidade = 'Rio Verde' AND departamento_pai_id IS NOT NULL), count(*)::text) FROM public.departamentos WHERE lower(nome) = 'vendas';
SELECT pg_temp.confere('carga: exemplo sem ninguem fica inativo e nao se apaga', NOT ativo, ativo::text) FROM public.departamentos WHERE nome = 'Exemplo Vazio';
SELECT pg_temp.confere('carga: cargo fora da lista com gente continua', (r::jsonb -> 'cargos_fora_da_lista_em_uso') ? 'Gerente' AND NOT (r::jsonb -> 'cargos_fora_da_lista_em_uso') ? 'Cargo Exemplo', r) FROM carga;
SELECT pg_temp.confere('carga: repetir nao cria nada', r::jsonb @> '{"departamentos_novos": 0, "cargos_novos": 0, "substitutos": 3}', r) FROM (SELECT pg_temp.tenta('1', 'SELECT public.estrutura_carregar(''00000000-0000-4000-8000-0000000000a1'', (SELECT j FROM lista), true)') r) t;

-- chefe pelo cargo
SELECT pg_temp.confere('chefia: sem ninguem no cargo, sem responsavel', pg_temp.chefe('vendas') IS NULL, pg_temp.chefe('vendas'));
UPDATE public.colaboradores SET cargo_id = (SELECT id FROM public.cargos WHERE nome = 'Direcao Teste'), cargo = 'Direcao Teste' WHERE id = '00000000-0000-4000-8000-0000000000c3';
SELECT pg_temp.confere('chefia: quem assume o cargo vira responsavel dos departamentos dele', pg_temp.chefe('vendas') = 'c3' AND pg_temp.chefe('Direcao Geral Teste') = 'c3', pg_temp.chefe('vendas'));
UPDATE public.colaboradores SET cargo_id = (SELECT id FROM public.cargos WHERE nome = 'Tecnologia Teste'), cargo = 'Tecnologia Teste' WHERE id = '00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('chefia: outro cargo, outro departamento', pg_temp.chefe('Sistemas Teste') = 'c9', pg_temp.chefe('Sistemas Teste'));
UPDATE public.colaboradores SET cargo_id = (SELECT id FROM public.cargos WHERE nome = 'Tecnologia Teste'), cargo = 'Tecnologia Teste' WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('chefia: dois no mesmo cargo, ninguem e escolhido no palpite', pg_temp.chefe('Sistemas Teste') IS NULL, pg_temp.chefe('Sistemas Teste'));
UPDATE public.colaboradores SET cargo_id = (SELECT id FROM public.cargos WHERE nome = 'Analista Teste'), cargo = 'Analista Teste' WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('chefia: saiu um, volta o outro', pg_temp.chefe('Sistemas Teste') = 'c9', pg_temp.chefe('Sistemas Teste'));

-- substitutos: dois juntos, ausencia e papel
SELECT pg_temp.confere('substituto: os dois juntos, na ordem', r = 'c4 1 t t,c9 2 t t', r) FROM (SELECT pg_temp.tenta('2', 'SELECT string_agg(concat_ws('' '', right(colaborador_id::text, 2), ordem, juntos, presente), '','' ORDER BY ordem) FROM public.quem_substitui(''00000000-0000-4000-8000-0000000000c3'')') r) t;
SET LOCAL session_replication_role = replica;
INSERT INTO public.afastamentos(colaborador_id, empresa_id, tipo, data_inicio, data_fim_prevista) SELECT '00000000-0000-4000-8000-0000000000c9', '00000000-0000-4000-8000-0000000000a1', (enum_range(NULL::public.tipo_afastamento))[1], current_date - 1, current_date + 5;
SET LOCAL session_replication_role = origin;
SELECT pg_temp.confere('substituto: afastado hoje, presente depois', h = 'c4 t,c9 f' AND d = 'c4 t,c9 t', h || ' | ' || d) FROM (SELECT pg_temp.tenta('2', q || ')') h, pg_temp.tenta('2', q || ', current_date + 30)') d
  FROM (SELECT 'SELECT string_agg(concat_ws('' '', right(colaborador_id::text, 2), presente), '','' ORDER BY ordem) FROM public.quem_substitui(''00000000-0000-4000-8000-0000000000c3''' q) z) t;
SELECT pg_temp.confere('substituto: usuario ' || n || ' nao ve', r ~ 'Sem permiss', r) FROM (SELECT n, pg_temp.tenta(n, 'SELECT count(*) FROM public.quem_substitui(''00000000-0000-4000-8000-0000000000c3'')') r FROM unnest(ARRAY['3', '4', '5']) n) t; -- 3 e gestor, mas nao o direto de c3
SELECT format('INSERT INTO public.cargos_substitutos(cargo_id, substituto_id, empresa_id, ordem) VALUES (%L, %L, ''00000000-0000-4000-8000-0000000000a1'', 1) RETURNING 1', (SELECT id FROM public.cargos WHERE nome = 'Vendedor' AND ativo LIMIT 1), (SELECT id FROM public.cargos WHERE nome = 'Analista Teste')) AS cmd_subst \gset
SELECT pg_temp.confere('substituto: ' || t, r ~ e, r) FROM (VALUES ('comum nao define', '4', 'row-level'), ('gestor nao define', '3', 'row-level'), ('RH de outra empresa nao define', '5', 'row-level'), ('RH define', '2', '^1$')) x(t, n, e), LATERAL (SELECT pg_temp.tenta(n, :'cmd_subst') r) y;

-- representante: fora do ponto e das ferias; cadastro completo sem salario
UPDATE public.colaboradores SET tipo_contrato = 'clt', cargo = 'Vendedor', cargo_id = (SELECT id FROM public.cargos WHERE nome = 'Vendedor' AND ativo LIMIT 1) WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('vinculo: CLT em cargo de representante vira pendencia do RH', 'tipo_contrato_do_cargo' = ANY (falta_completar) AND 'empregador_id' = ANY (falta_completar), falta_completar::text) FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('vinculo: ninguem e trocado sozinho', tipo_contrato = 'clt', tipo_contrato::text) FROM public.colaboradores WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('aviso: um so, para o RH', n = 1, n::text) FROM (SELECT public.avisar_rh_cadastro_pendente() n) t;
SELECT pg_temp.confere('aviso: numeros, sem nome de ninguem', count(*) = 1 AND bool_and(right(user_id::text, 1) = '2' AND mensagem ~ 'CNPJ' AND mensagem ~ 'vínculo' AND mensagem !~ 'Ficticio'), string_agg(right(user_id::text, 1) || mensagem, ' | ')) FROM public.notificacoes WHERE entidade_tipo = 'cadastro_pendente';
SELECT pg_temp.confere('aviso: nao repete na mesma semana', n = 0, n::text) FROM (SELECT public.avisar_rh_cadastro_pendente() n) t;
UPDATE public.colaboradores SET cadastro_incompleto = true, status = 'pendente', metadata = '{"situacao_na_carga": "ativo"}', salario_base = 0 WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('CLT sem salario continua incompleto', cadastro_incompleto, NULL) FROM public.colaboradores WHERE id = '00000000-0000-4000-8000-0000000000c4';
UPDATE public.colaboradores SET tipo_contrato = 'representante' WHERE id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('representante: cadastro completo sem salario, CNPJ ou PIS', NOT c.cadastro_incompleto AND c.status = 'ativo' AND falta_para_ativar = '{}' AND NOT falta_completar && ARRAY['empregador_id', 'tipo_contrato_do_cargo', 'jornada_id', 'pis_pasep'], v.falta_completar::text || v.falta_para_ativar::text) FROM public.vw_colaboradores_situacao_cadastro v JOIN public.colaboradores c ON c.id = v.colaborador_id WHERE c.id = '00000000-0000-4000-8000-0000000000c4';
SELECT pg_temp.confere('representante: ' || t, r ~ 'Representante comercial', r) FROM (VALUES
  ('nao bate ponto', '4', 'SELECT 1 FROM public.registrar_batida_ponto(''00000000-0000-4000-8000-0000000000c4'', ''00000000-0000-4000-8000-0000000000a1'', current_date, ''08:00'', ''entrada'')'),
  ('nao pede ajuste', '4', 'INSERT INTO public.solicitacoes_ajuste_ponto(colaborador_id, empresa_id, data_ponto, hora_sugerida, tipo_ponto, motivo) VALUES (''00000000-0000-4000-8000-0000000000c4'', ''00000000-0000-4000-8000-0000000000a1'', current_date, ''08:00'', ''entrada'', ''x'') RETURNING 1'),
  ('nao tem lancamento na folha', '2', 'INSERT INTO public.eventos_variaveis(empresa_id, colaborador_id, competencia, rubrica_id, referencia, valor) VALUES (''00000000-0000-4000-8000-0000000000a1'', ''00000000-0000-4000-8000-0000000000c4'', ''2027-01'', gen_random_uuid(), 0, 10) RETURNING 1'),
  ('nao entra na programacao de ferias', '2', 'INSERT INTO public.ferias_programacao(empresa_id, colaborador_id, ano, mes_previsto, dias_previstos) VALUES (''00000000-0000-4000-8000-0000000000a1'', ''00000000-0000-4000-8000-0000000000c4'', 2027, 5, 30) RETURNING 1')) x(t, n, c), LATERAL (SELECT pg_temp.tenta(n, c) r) y;

-- destino da comissao: sem padrao, so RH e administrador
SELECT pg_temp.confere('destino: nasce sem decisao', count(*) = 0, count(*)::text) FROM public.comissao_destinos;
SELECT pg_temp.confere('destino: ' || t, r ~ e, r) FROM (VALUES ('comum nao define', '4', 'row-level'), ('gestor nao define', '3', 'row-level'), ('RH define', '2', '^1$')) x(t, n, e),
  LATERAL (SELECT pg_temp.tenta(n, 'INSERT INTO public.comissao_destinos(empresa_id, tipo_contrato, destino, definido_por) VALUES (''00000000-0000-4000-8000-0000000000a1'', ''representante'', ''conta_a_pagar'', ''00000000-0000-4000-8000-000000000001'') RETURNING 1') r) y;
SELECT pg_temp.confere('destino: guarda quem definiu, nao quem a tela diz', right(definido_por::text, 1) = '2', definido_por::text) FROM public.comissao_destinos;
SELECT pg_temp.confere('destino: gestor nao le', r = '0', r) FROM (SELECT pg_temp.tenta('3', 'SELECT count(*) FROM public.comissao_destinos') r) t;
SELECT pg_temp.confere('trilha: substitutos e destino ficam registrados', count(DISTINCT tabela) = 2, string_agg(DISTINCT tabela, ',')) FROM public.audit_log WHERE tabela IN ('cargos_substitutos', 'comissao_destinos');
SELECT pg_temp.confere('destino: a carga grava o que o dono decidiu, e repetir nao mexe', a::jsonb @> '{"destinos_novos_ou_mudados": 1}' AND b::jsonb @> '{"destinos_novos_ou_mudados": 0}', a || b) FROM (
  SELECT pg_temp.tenta('2', c) a, pg_temp.tenta('2', c) b FROM (SELECT 'SELECT public.estrutura_carregar(''00000000-0000-4000-8000-0000000000a1'', (SELECT j FROM lista) || ''{"comissao_destinos": {"representante": "conta_a_pagar", "clt": "folha"}}'', true)' c) x) t;

-- trocar os substitutos pela tela, de uma vez
CREATE TEMP TABLE alvo AS SELECT (SELECT id FROM public.cargos WHERE nome = 'Direcao Teste' AND ativo) d, (SELECT id FROM public.cargos WHERE nome = 'Analista Teste' AND ativo) a, (SELECT id FROM public.cargos WHERE nome = 'Tecnologia Teste' AND ativo) t;
CREATE FUNCTION pg_temp.troca(n text, ids uuid[], juntos boolean) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.tenta(n, format('SELECT public.definir_substitutos_do_cargo(%L, %L, %L)::text', (SELECT d FROM alvo), ids, juntos)) $$;
CREATE FUNCTION pg_temp.lista_de() RETURNS text LANGUAGE sql AS $$ SELECT concat_ws(' ', k.substituicao, (SELECT string_agg(z.nome, '>' ORDER BY s.ordem) FROM public.cargos_substitutos s JOIN public.cargos z ON z.id = s.substituto_id WHERE s.cargo_id = k.id)) FROM public.cargos k WHERE k.id = (SELECT d FROM alvo) $$;
SELECT pg_temp.confere('substitutos: usuario ' || n || ' nao troca', r ~ 'Só o RH', r) FROM (SELECT n, pg_temp.troca(n, ARRAY[a], false) r FROM alvo, unnest(ARRAY['3','4','5']) n) x;
SELECT pg_temp.confere('substitutos: juntos pede dois', r ~ 'pelo menos dois', r) FROM (SELECT pg_temp.troca('2', ARRAY[a], true) r FROM alvo) x;
SELECT pg_temp.confere('substitutos: repetido e recusado', r ~ 'duas vezes', r) FROM (SELECT pg_temp.troca('2', ARRAY[a, a], false) r FROM alvo) x;
SELECT pg_temp.confere('substitutos: RH troca a ordem', r !~ 'erro', r) FROM (SELECT pg_temp.troca('2', ARRAY[t, a], false) r FROM alvo) x;
SELECT pg_temp.confere('substitutos: ficou a lista nova', pg_temp.lista_de() = 'um Tecnologia Teste>Analista Teste', pg_temp.lista_de());
SELECT pg_temp.confere('substitutos: o proprio cargo e recusado', r ~ 'erro', r) FROM (SELECT pg_temp.troca('2', ARRAY[a, d], true) r FROM alvo) x;
SELECT pg_temp.confere('substitutos: recusa nao deixa pela metade', pg_temp.lista_de() = 'um Tecnologia Teste>Analista Teste', pg_temp.lista_de());
SELECT pg_temp.confere('substitutos: dois juntos', pg_temp.troca('2', ARRAY[a, t], true) !~ 'erro') FROM alvo;
SELECT pg_temp.confere('substitutos: valem so juntos', pg_temp.lista_de() = 'juntos Analista Teste>Tecnologia Teste', pg_temp.lista_de());
SELECT pg_temp.confere('substitutos: lista vazia tira todos', pg_temp.troca('2', '{}', false) !~ 'erro');
SELECT pg_temp.confere('substitutos: ninguem', pg_temp.lista_de() = 'um', pg_temp.lista_de());

-- horario do departamento: a lista grava, o que falta fica a confirmar, e a pessoa aparece para o RH
CREATE TEMP TABLE hora AS SELECT jsonb_set(jsonb_set(j, '{departamentos,1,expediente}', '{"dias": [1, 2, 3, 4, 5], "entrada": "08:00", "saida": "18:00"}'), '{departamentos,2,expediente}', '{"dias": [5, 1], "entrada": "08:00", "saida": "18:00", "intervalo": 72}') j FROM lista;
SELECT pg_temp.confere('horario invalido nao grava nada', r -> 'problemas' @> '[{"tipo": "expediente_invalido"}]' AND r ->> 'gravado' = 'false', r::text) FROM (SELECT public.estrutura_carregar('00000000-0000-4000-8000-0000000000a1', jsonb_set(j, '{departamentos,1,expediente,entrada}', '"8h"'), true) r FROM hora) x;
SELECT pg_temp.confere('horario entra pela lista', r ->> 'gravado' = 'true', r::text) FROM (SELECT public.estrutura_carregar('00000000-0000-4000-8000-0000000000a1', j, true) r FROM hora) x;
CREATE FUNCTION pg_temp.expediente(n text) RETURNS text LANGUAGE sql AS $$ SELECT concat_ws(' ', expediente_dias::text, to_char(expediente_entrada, 'HH24:MI'), to_char(expediente_saida, 'HH24:MI'), coalesce(expediente_intervalo_minutos::text, 'a confirmar')) FROM public.departamentos WHERE nome ILIKE n AND ativo AND empresa_id = '00000000-0000-4000-8000-0000000000a1' $$;
SELECT pg_temp.confere('sem almoco fica a confirmar', pg_temp.expediente('vendas') = '{1,2,3,4,5} 08:00 18:00 a confirmar', pg_temp.expediente('vendas'));
SELECT pg_temp.confere('completo', pg_temp.expediente('Sistemas Teste') = '{1,5} 08:00 18:00 72', pg_temp.expediente('Sistemas Teste'));
SELECT pg_temp.confere('carregar de novo sem horario nao apaga o que esta', (SELECT public.estrutura_carregar('00000000-0000-4000-8000-0000000000a1', j, true) ->> 'gravado' FROM lista) = 'true');
SELECT pg_temp.confere('continua la', pg_temp.expediente('Sistemas Teste') = '{1,5} 08:00 18:00 72', pg_temp.expediente('Sistemas Teste'));
UPDATE public.colaboradores SET departamento = 'Vendas', tipo_contrato = 'clt', jornada_id = NULL, horario_entrada = NULL, horario_saida = NULL WHERE id = '00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('horario a confirmar aparece para o RH', 'jornada_id' = ANY (falta_completar)) FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id = '00000000-0000-4000-8000-0000000000c9';
DELETE FROM public.notificacoes WHERE entidade_tipo = 'cadastro_pendente';
SELECT pg_temp.confere('e no aviso da semana', public.avisar_rh_cadastro_pendente() >= 1);
SELECT pg_temp.confere('com o efeito no ponto escrito', bool_or(mensagem ~ 'horário a confirmar: o ponto não gera hora extra nem falta'), string_agg(mensagem, ' | ')) FROM public.notificacoes WHERE entidade_tipo = 'cadastro_pendente';
UPDATE public.departamentos SET expediente_intervalo_minutos = 72 WHERE nome ILIKE 'vendas' AND ativo;
SELECT pg_temp.confere('almoco preenchido: sai da lista', NOT 'jornada_id' = ANY (falta_completar)) FROM public.vw_colaboradores_situacao_cadastro WHERE colaborador_id = '00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('dia que nao existe e recusado', pg_temp.tenta('2', 'UPDATE public.departamentos SET expediente_dias = ''{1,8}'' WHERE nome ILIKE ''vendas'' RETURNING 1') ~ 'departamentos_expediente_chk');

-- a carga aponta o erro pelo nome, em vez de parar com erro do banco
CREATE FUNCTION pg_temp.problema(j jsonb) RETURNS text LANGUAGE sql AS $$ SELECT coalesce(string_agg(DISTINCT p ->> 'tipo', ',' ORDER BY p ->> 'tipo'), 'nenhum') FROM jsonb_array_elements(public.estrutura_carregar('00000000-0000-4000-8000-0000000000a1', j, true) -> 'problemas') p $$;
SELECT pg_temp.confere('carga recusa: ' || n, r = e, r) FROM (SELECT n, e, pg_temp.problema(jsonb_set(h.j, caminho, valor)) r FROM hora h, (VALUES
  ('almoco de 5 horas', 'expediente_invalido', '{departamentos,2,expediente,intervalo}'::text[], '300'::jsonb),
  ('dia repetido', 'expediente_invalido', '{departamentos,2,expediente,dias}', '[1, 2, 1]'),
  ('dia que nao existe', 'expediente_invalido', '{departamentos,2,expediente,dias}', '[7]'),
  ('departamento em circulo', 'departamento_em_circulo', '{departamentos,0,pai}', '"Vendas"'),
  ('nome de origem repetido', 'de_para_repetido', '{de_para,1}', '{"origem": "BITRIX", "nome": "ti - antigo", "departamento": "Vendas"}'),
  ('lista certa passa', 'nenhum', '{departamentos,2,expediente,intervalo}', '240')) x(n, e, caminho, valor)) y;

-- ferias em analise nao tira o substituto do posto; aprovada tira
CREATE TEMP TABLE quem AS SELECT '00000000-0000-4000-8000-0000000000c3'::uuid titular, '00000000-0000-4000-8000-0000000000c9'::uuid reserva;
SET LOCAL session_replication_role = replica;
UPDATE public.colaboradores SET cargo_id = (SELECT d FROM alvo), status = 'ativo' WHERE id = (SELECT titular FROM quem);
UPDATE public.colaboradores SET cargo_id = (SELECT a FROM alvo), status = 'ativo', tipo_contrato = 'clt', empresa_id = '00000000-0000-4000-8000-0000000000a1' WHERE id = (SELECT reserva FROM quem);
DELETE FROM public.cargos_substitutos WHERE cargo_id = (SELECT d FROM alvo);
INSERT INTO public.cargos_substitutos(cargo_id, substituto_id, empresa_id, ordem) SELECT d, a, '00000000-0000-4000-8000-0000000000a1', 1 FROM alvo;
DELETE FROM public.ferias WHERE colaborador_id = (SELECT reserva FROM quem); DELETE FROM public.afastamentos WHERE colaborador_id = (SELECT reserva FROM quem);
CREATE FUNCTION pg_temp.presente(s text) RETURNS boolean LANGUAGE plpgsql AS $$ BEGIN
  DELETE FROM public.ferias WHERE colaborador_id = (SELECT reserva FROM quem);
  INSERT INTO public.ferias(colaborador_id, empresa_id, periodo_aquisitivo_id, data_inicio, data_fim, dias_gozo, salario_base, valor_ferias, valor_terco, valor_total, valor_liquido, status)
  SELECT reserva, '00000000-0000-4000-8000-0000000000a1', gen_random_uuid(), '2027-03-01', '2027-03-30', 30, 1, 1, 1, 1, 1, s FROM quem;
  RETURN (SELECT bool_or(q.presente) FROM public.quem_substitui((SELECT titular FROM quem), '2027-03-10') q WHERE q.colaborador_id = (SELECT reserva FROM quem)); END $$;
SELECT pg_temp.confere('substituto com ferias ' || s || ': presente = ' || e, r IS NOT DISTINCT FROM e, r::text) FROM (SELECT s, e, pg_temp.presente(s) r FROM (VALUES ('solicitada', true), ('em_analise', true), ('pendente_aprovacao', true), ('vencida', true), ('rejeitada', true), ('aprovada', false), ('agendada', false), ('em_gozo', false)) x(s, e)) y;
SET LOCAL session_replication_role = origin;
SELECT pg_temp.confere('representante nao entra no banco de horas', count(*) = 1) FROM pg_trigger WHERE tgrelid = 'public.banco_horas'::regclass AND tgname = 'trg_representante_fora_da_clt';
