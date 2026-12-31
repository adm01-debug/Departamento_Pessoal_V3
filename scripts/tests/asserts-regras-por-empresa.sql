-- Provas de acesso por papel e por empresa sobre a estrutura real, com dados ficticios. Roda em BEGIN..ROLLBACK.
-- Pessoas da ensaio-semente.sql: 1 admin, 2 RH, 3 gestor, 4 comum (empresa A), 5 RH da empresa B.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.u(_fim text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-4000-8000-' || lpad(_fim, 12, '0'))::uuid $$;
-- so conta como recusa a falta de permissao: outro erro reprova a prova
CREATE FUNCTION pg_temp.recusa(cmd text, msg text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE cmd; RAISE EXCEPTION 'nao recusou'; EXCEPTION WHEN OTHERS THEN
  IF SQLSTATE = '42501' OR SQLERRM ~* 'sem permiss|acesso negado' THEN RETURN 'ok: ' || msg; END IF;
  RAISE EXCEPTION 'FALHOU: % (%)', msg, SQLERRM; END $$;
-- linhas que o comando alcanca, sem deixar efeito
CREATE FUNCTION pg_temp.linhas(cmd text) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE n bigint; BEGIN
  BEGIN EXECUTE cmd; GET DIAGNOSTICS n = ROW_COUNT; RAISE EXCEPTION 'desfaz' USING ERRCODE = 'ZZ999'; EXCEPTION WHEN SQLSTATE 'ZZ999' THEN NULL; END;
  RETURN n; END $$;
CREATE FUNCTION pg_temp.semeia(_t text, _j jsonb) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c text; BEGIN
  SELECT string_agg(quote_ident(k), ',') INTO c FROM jsonb_object_keys(_j) k
   WHERE EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = ('public.' || _t)::regclass AND a.attname = k AND NOT a.attisdropped);
  EXECUTE format('INSERT INTO public.%1$I (%2$s) SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)', _t, c) USING _j;
END $$;

SET LOCAL session_replication_role = replica;
UPDATE colaboradores SET supervisor_id = pg_temp.u('c3') WHERE id IN (pg_temp.u('c4'), pg_temp.u('c9'));
SELECT count(pg_temp.semeia(t, jsonb_build_object('id', pg_temp.u(i), 'empresa_id', pg_temp.u('a1')) || j)) FROM (VALUES
  ('medidas_disciplinares', 'd1', '{"tipo":"suspensao","descricao":"x","data_ocorrencia":"2026-12-01","status_workflow":"aplicada","colaborador_id":"00000000-0000-4000-8000-0000000000c9"}'::jsonb),
  ('medidas_disciplinares_anexos', 'd2', '{"medida_id":"00000000-0000-4000-8000-0000000000d1","nome_arquivo":"x","storage_path":"x"}'),
  ('admissoes', 'd3', '{"nome":"Candidata Ficticia","cargo":"x","departamento":"x","salario_proposto":1,"data_prevista":"2027-01-04"}'),
  ('documentos_admissao', 'd4', '{"admissao_id":"00000000-0000-4000-8000-0000000000d3","tipo":"rg","nome_arquivo":"x","url":"x"}'),
  ('periodos_aquisitivos', 'd5', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c4","data_inicio":"2025-12-01","data_fim":"2026-11-30","dias_direito":30,"numero_periodo":1}'),
  ('ferias', 'd6', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c4","periodo_aquisitivo_id":"00000000-0000-4000-8000-0000000000d5","data_inicio":"2027-06-01","data_fim":"2027-06-30","dias_gozo":30,"salario_base":1,"valor_ferias":1,"valor_terco":1,"valor_total":1,"valor_liquido":1,"aprovado_gestor":true,"status":"aprovada"}'),
  ('ferias_aprovacoes_log', 'd7', '{"ferias_id":"00000000-0000-4000-8000-0000000000d6","nivel":"rh","status":"aprovado"}'),
  ('premiacoes_campanhas', 'd8', '{"nome":"x","data_inicio":"2026-12-01","data_fim":"2026-12-31"}'),
  ('premiacoes_regras', 'd9', '{"campanha_id":"00000000-0000-4000-8000-0000000000d8","titulo":"x","tipo_calculo":"fixo"}'),
  ('premiacoes_pagamentos', 'da', '{"campanha_id":"00000000-0000-4000-8000-0000000000d8","regra_id":"00000000-0000-4000-8000-0000000000d9","colaborador_id":"00000000-0000-4000-8000-0000000000c4","valor_calculado":10}'),
  ('clinicas_partners', 'db', '{"razao_social":"x","cnpj":"x"}'),
  ('clinicas_partners_servicos', 'dc', '{"clinica_id":"00000000-0000-4000-8000-0000000000db","tipo_exame":"x"}'),
  ('clinicas_partners_horarios', 'dd', '{"clinica_id":"00000000-0000-4000-8000-0000000000db","dia_semana":1,"hora_abertura":"08:00","hora_fechamento":"12:00"}'),
  ('epis_fichas', 'e1', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c9","responsavel_nome":"x"}'),
  ('epis_fichas', 'e2', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c4","responsavel_nome":"x"}'),
  ('epis_fichas_itens', 'e3', '{"ficha_id":"00000000-0000-4000-8000-0000000000e1","descricao":"x"}'),
  ('epis_fichas_itens', 'e4', '{"ficha_id":"00000000-0000-4000-8000-0000000000e2","descricao":"x"}'),
  ('epis_fichas_assinaturas', 'e5', '{"ficha_id":"00000000-0000-4000-8000-0000000000e1","assinatura_tipo":"canvas","assinatura_dados":"x","hash_sha256":"x"}'),
  ('epis_fichas_assinaturas', 'e6', '{"ficha_id":"00000000-0000-4000-8000-0000000000e2","assinatura_tipo":"canvas","assinatura_dados":"x","hash_sha256":"x"}'),
  ('sst_regimento_documentos', 'e7', '{"titulo":"x","conteudo_html":"x","versao":1,"status":"RASCUNHO"}'),
  ('sst_regimento_assinaturas', 'e8', '{"documento_id":"00000000-0000-4000-8000-0000000000e7","colaborador_id":"00000000-0000-4000-8000-0000000000c9","hash_documento":"x","hash_assinatura":"x"}'),
  ('pendencias', 'e9', '{"tipo":"ferias","titulo":"x"}'),
  ('workflows_execucoes', 'ea', '{"entidade_tipo":"admissao","entidade_id":"00000000-0000-4000-8000-0000000000d3","workflow_id":"00000000-0000-4000-8000-0000000000ff"}'),
  ('workflows_execucoes', 'eb', '{"entidade_tipo":"ferias","entidade_id":"00000000-0000-4000-8000-0000000000d6","workflow_id":"00000000-0000-4000-8000-0000000000ff"}'),
  ('workflows_execucoes', 'ec', '{"entidade_tipo":"ferias","entidade_id":"00000000-0000-4000-8000-0000000000d6","workflow_id":"00000000-0000-4000-8000-0000000000ff","solicitante_id":"00000000-0000-4000-8000-000000000004"}'),
  ('workflows_historico', 'ed', '{"execucao_id":"00000000-0000-4000-8000-0000000000ea","acao":"x"}'),
  ('workflows_historico', 'ee', '{"execucao_id":"00000000-0000-4000-8000-0000000000ec","acao":"x"}'),
  ('documentos', 'f1', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c4","nome":"x","tipo":"x","validado":true}'),
  ('documentos', 'f2', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c4","nome":"x","tipo":"x","validado":false}'),
  ('pesquisas', 'f3', '{"titulo":"x"}'),
  ('pesquisas_perguntas', 'f4', '{"pesquisa_id":"00000000-0000-4000-8000-0000000000f3","texto":"x"}'),
  ('competencias_config', 'f5', '{"nome":"x"}'),
  ('beneficio_regras_elegibilidade', 'f6', '{}'),
  ('logs_sincronizacao', 'f7', '{"sistema_externo":"x","tipo_entidade":"x","status":"x"}'),
  ('automacao_logs', 'f8', '{"tipo_evento":"x","status":"x"}'),
  ('afdt_importacoes', 'f9', '{"tipo":"AFDT","nome_arquivo":"x"}'),
  ('afdt_divergencias', 'fb', '{"importacao_id":"00000000-0000-4000-8000-0000000000f9","tipo":"sem_batida","resolvido":false}'),
  ('contrato_templates', 'fc', '{"nome":"x","tipo_contrato":"clt_indeterminado","corpo_html":"x"}'),
  ('contratos_gerados', 'fd', '{"template_id":"00000000-0000-4000-8000-0000000000fc","template_versao":1,"colaborador_id":"00000000-0000-4000-8000-0000000000c9","status":"gerado"}'),
  ('registros_ponto', 'fa', '{"colaborador_id":"00000000-0000-4000-8000-0000000000c4","data":"2026-12-04"}')
) s(t, i, j);
SET LOCAL session_replication_role = origin;
SET LOCAL ROLE authenticated;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM medidas_disciplinares_anexos) AND NOT EXISTS (SELECT 1 FROM documentos_admissao) AND NOT EXISTS (SELECT 1 FROM ferias_aprovacoes_log)
  AND NOT EXISTS (SELECT 1 FROM premiacoes_pagamentos) AND NOT EXISTS (SELECT 1 FROM premiacoes_regras) AND NOT EXISTS (SELECT 1 FROM automacao_logs)
  AND NOT EXISTS (SELECT 1 FROM epis_fichas) AND NOT EXISTS (SELECT 1 FROM epis_fichas_itens) AND NOT EXISTS (SELECT 1 FROM workflows_execucoes), 'nao le registros desta empresa');
SELECT pg_temp.espera(pg_temp.linhas(format('UPDATE %I SET %I = %s', t, c, v)) = 0, 'nao altera ' || t || ', nem sem filtro')
  FROM (VALUES ('medidas_disciplinares_anexos', 'nome_arquivo', '''y'''), ('documentos_admissao', 'nome_arquivo', '''y'''), ('premiacoes_pagamentos', 'valor_aprovado', '999'),
               ('premiacoes_regras', 'titulo', '''y'''), ('periodos_aquisitivos', 'dias_direito', '1'), ('clinicas_partners_servicos', 'tipo_exame', '''y''')) x(t, c, v);
SELECT pg_temp.espera(pg_temp.linhas('DELETE FROM ' || t) = 0, 'nao exclui ' || t) FROM unnest(ARRAY['medidas_disciplinares_anexos', 'documentos_admissao', 'periodos_aquisitivos', 'clinicas_partners_horarios']) t;
SELECT pg_temp.recusa($$INSERT INTO premiacoes_regras(campanha_id,titulo,tipo_calculo) VALUES (pg_temp.u('d8'),'x','fixo')$$, 'nao inclui regra em campanha desta empresa');
SELECT pg_temp.recusa($$INSERT INTO medidas_disciplinares_anexos(medida_id,nome_arquivo,storage_path) VALUES (pg_temp.u('d1'),'x','x')$$, 'nao anexa em medida desta empresa');
SELECT pg_temp.recusa($$SELECT sst_regimento_publicar(pg_temp.u('e7'))$$, 'nao publica o regimento desta empresa');
SELECT pg_temp.espera((SELECT bool_and(r LIKE 'ok%') FROM (SELECT pg_temp.recusa(c, c) FROM unnest(ARRAY[
   $$SELECT admissao_anexar_documento_rh(pg_temp.u('d3'),'rg','x','x',1)$$, $$SELECT next_cnab_sequencial(pg_temp.u('a1'),'001')$$, $$SELECT notificar_divergencias_afdt(pg_temp.u('f9'))$$,
   $$SELECT sugerir_proxima_medida(pg_temp.u('c9'),pg_temp.u('a1'))$$, $$SELECT sst_cat_dashboard(pg_temp.u('a1'))$$, $$SELECT admin_list_pii_access(pg_temp.u('a1'))$$, $$SELECT admin_list_pii_alerts(pg_temp.u('a1'))$$]) c) x(r)), 'funcoes desta empresa recusam');
DO $$ BEGIN PERFORM assinar_aviso_ferias(pg_temp.u('d6'), repeat('a', 64), 'x', NULL, 'x'); RAISE EXCEPTION 'FALHOU: assinou aviso de outra empresa'; EXCEPTION WHEN SQLSTATE '02000' THEN NULL; END $$;
SELECT 'ok: aviso de ferias desta empresa responde como inexistente';
DO $$ BEGIN PERFORM contrato_gerar_token_assinatura(pg_temp.u('fd')); RAISE EXCEPTION 'FALHOU: gerou link de contrato'; EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'Contrato não encontrado' THEN RAISE; END IF; END $$;
SELECT 'ok: contrato responde como inexistente, sem conferir CPF';

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.espera((SELECT array_agg(id) = ARRAY[pg_temp.u('e2')] FROM epis_fichas) AND (SELECT array_agg(id) = ARRAY[pg_temp.u('e4')] FROM epis_fichas_itens) AND (SELECT array_agg(id) = ARRAY[pg_temp.u('e6')] FROM epis_fichas_assinaturas), 'ficha de EPI: so a propria, com itens e assinatura');
SELECT pg_temp.espera((SELECT array_agg(id) = ARRAY[pg_temp.u('ec')] FROM workflows_execucoes) AND (SELECT array_agg(id) = ARRAY[pg_temp.u('ee')] FROM workflows_historico), 'andamento: so o processo que abriu');
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM pendencias) AND NOT EXISTS (SELECT 1 FROM logs_sincronizacao) AND NOT EXISTS (SELECT 1 FROM sst_regimento_assinaturas), 'pendencia, integracao e assinatura de colega: nao le');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM periodos_aquisitivos) AND pg_temp.linhas('UPDATE periodos_aquisitivos SET dias_direito = 20') = 0 AND pg_temp.linhas('DELETE FROM periodos_aquisitivos') = 0, 'saldo de ferias: le o proprio e nao altera nem exclui');
SELECT pg_temp.recusa($$INSERT INTO periodos_aquisitivos(colaborador_id,data_inicio,data_fim) VALUES (pg_temp.u('c4'),'2024-12-01','2025-11-30')$$, 'nao inclui periodo de ferias');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM premiacoes_pagamentos) AND pg_temp.linhas('UPDATE premiacoes_pagamentos SET valor_aprovado = 999') = 0, 'premiacao: le o proprio pagamento e nao altera');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM competencias_config) AND (SELECT count(*) = 1 FROM clinicas_partners_servicos), 'cadastros de apoio continuam legiveis');
SELECT pg_temp.espera(pg_temp.linhas(format('UPDATE %I SET %I = NULL', t, c)) = 0 AND pg_temp.linhas('DELETE FROM ' || t) = 0, 'nao altera nem exclui ' || t)
  FROM (VALUES ('competencias_config', 'descricao'), ('beneficio_regras_elegibilidade', 'tempo_casa_minimo'), ('clinicas_partners_servicos', 'preco'), ('clinicas_partners_horarios', 'ativo')) x(t, c);
SELECT pg_temp.recusa($$INSERT INTO competencias_config(empresa_id,nome) VALUES (pg_temp.u('a1'),'x')$$, 'nao inclui competencia');
SELECT pg_temp.recusa($$INSERT INTO sst_regimento_assinaturas(documento_id,colaborador_id,empresa_id,hash_documento,hash_assinatura) VALUES (pg_temp.u('e7'),pg_temp.u('c3'),pg_temp.u('a1'),'x','x')$$, 'nao assina regimento por colega');
SELECT pg_temp.espera(pg_temp.linhas($$INSERT INTO sst_regimento_assinaturas(documento_id,colaborador_id,empresa_id,hash_documento,hash_assinatura) VALUES (pg_temp.u('e7'),pg_temp.u('c4'),pg_temp.u('a1'),'x','x')$$) = 1, 'assina o regimento por si');
SELECT pg_temp.recusa($$INSERT INTO pesquisas_respostas(pesquisa_id,pergunta_id,colaborador_id,valor_numerico) VALUES (pg_temp.u('f3'),pg_temp.u('f4'),pg_temp.u('c9'),1)$$, 'nao responde pesquisa por colega');
WITH r AS (INSERT INTO pesquisas_respostas(pesquisa_id,pergunta_id,colaborador_id,valor_numerico) VALUES (pg_temp.u('f3'),pg_temp.u('f4'),pg_temp.u('c4'),5),(pg_temp.u('f3'),pg_temp.u('f4'),NULL,4) RETURNING 1)
SELECT pg_temp.espera((SELECT count(*) = 2 FROM r), 'responde por si e de forma anonima, e recebe a linha de volta');
SELECT pg_temp.recusa($$INSERT INTO documentos(empresa_id,colaborador_id,nome,tipo,validado) VALUES (pg_temp.u('a1'),pg_temp.u('c4'),'x','x',true)$$, 'nao inclui documento ja validado');
SELECT pg_temp.espera(pg_temp.linhas($$INSERT INTO documentos(empresa_id,colaborador_id,nome,tipo) VALUES (pg_temp.u('a1'),pg_temp.u('c4'),'x','x')$$) = 1 AND pg_temp.linhas('DELETE FROM documentos') = 1, 'inclui o proprio documento e so exclui o que o RH nao validou');
SELECT pg_temp.recusa($$INSERT INTO ajustes_ponto(registro_ponto_id,colaborador_id,campo_alterado,motivo,status) VALUES (pg_temp.u('fa'),pg_temp.u('c4'),'x','x','aprovado')$$, 'nao abre ajuste ja aprovado');
SELECT pg_temp.recusa($$INSERT INTO bitrix24_sync_logs(tipo,direcao) VALUES ('x','x')$$, 'nao escreve no registro da integracao');
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM dp_slow_queries) AND NOT EXISTS (SELECT 1 FROM v_slow_queries_top50) AND NOT EXISTS (SELECT 1 FROM dp_security_advisors), 'nao ve painel tecnico');
SELECT pg_temp.espera((SELECT bool_and(r LIKE 'ok%') FROM (SELECT pg_temp.recusa(c, c) FROM unnest(ARRAY[
   $$SELECT admissao_anexar_documento_rh(pg_temp.u('d3'),'rg','x','x',1)$$, $$SELECT next_cnab_sequencial(pg_temp.u('a1'),'001')$$, $$SELECT notificar_divergencias_afdt(pg_temp.u('f9'))$$,
   $$SELECT sugerir_proxima_medida(pg_temp.u('c9'),pg_temp.u('a1'))$$, $$SELECT sst_cat_dashboard(pg_temp.u('a1'))$$, $$SELECT sst_regimento_publicar(pg_temp.u('e7'))$$]) c) x(r)), 'funcoes do RH recusam');

DO $$ BEGIN PERFORM contrato_gerar_token_assinatura(pg_temp.u('fd')); RAISE EXCEPTION 'FALHOU: gerou link de contrato'; EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'Contrato não encontrado' THEN RAISE; END IF; END $$;
SELECT 'ok: contrato responde como inexistente, sem conferir CPF';

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.espera((SELECT count(*) = 1 FROM periodos_aquisitivos) AND pg_temp.linhas('UPDATE periodos_aquisitivos SET dias_direito = 20') = 0 AND pg_temp.linhas('DELETE FROM periodos_aquisitivos') = 0, 'periodo de ferias da equipe: le e nao altera');
SELECT pg_temp.espera((SELECT count(*) = 2 FROM epis_fichas) AND (SELECT count(*) = 2 FROM epis_fichas_itens) AND NOT EXISTS (SELECT 1 FROM epis_fichas_assinaturas), 'ficha de EPI da equipe, sem a assinatura');
SELECT pg_temp.espera((SELECT array_agg(id ORDER BY id) = ARRAY[pg_temp.u('eb'), pg_temp.u('ec')] FROM workflows_execucoes) AND (SELECT count(*) = 1 FROM pendencias), 'processos da equipe, menos admissao; e pendencias');
SELECT pg_temp.espera(NOT EXISTS (SELECT 1 FROM ferias_aprovacoes_log) AND NOT EXISTS (SELECT 1 FROM automacao_logs) AND NOT EXISTS (SELECT 1 FROM logs_sincronizacao) AND NOT EXISTS (SELECT 1 FROM medidas_disciplinares_anexos), 'historico de ferias, automacao, integracao e anexo de medida: nao le');
SELECT pg_temp.espera(pg_temp.linhas($$INSERT INTO competencias_config(empresa_id,nome) VALUES (pg_temp.u('a1'),'y')$$) = 1 AND pg_temp.linhas('UPDATE competencias_config SET nome = ''z''') = 1, 'cadastra competencia');
SELECT pg_temp.recusa(c, c) FROM unnest(ARRAY[$$SELECT admin_list_pii_access(pg_temp.u('a1'))$$, $$SELECT admin_list_pii_alerts(pg_temp.u('a1'))$$, $$SELECT sugerir_proxima_medida(pg_temp.u('c9'),pg_temp.u('a1'))$$]) c;

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.espera((SELECT count(*) FROM medidas_disciplinares_anexos) + (SELECT count(*) FROM documentos_admissao) + (SELECT count(*) FROM ferias_aprovacoes_log) + (SELECT count(*) FROM premiacoes_pagamentos) + (SELECT count(*) FROM premiacoes_regras) = 5, 'le anexo, documento, historico de ferias e premiacao');
SELECT pg_temp.espera((SELECT count(*) FROM epis_fichas) = 2 AND (SELECT count(*) FROM epis_fichas_assinaturas) = 2 AND (SELECT count(*) FROM workflows_execucoes) = 3 AND (SELECT count(*) FROM workflows_historico) = 2 AND (SELECT count(*) FROM pendencias) = 1 AND (SELECT count(*) FROM logs_sincronizacao) = 1 AND (SELECT count(*) FROM sst_regimento_assinaturas) = 1, 'le fichas, processos, pendencias e integracao');
SELECT pg_temp.espera(pg_temp.linhas(format('UPDATE %I SET %I = %s', t, c, v)) = 1, 'altera ' || t)
  FROM (VALUES ('medidas_disciplinares_anexos', 'nome_arquivo', '''y'''), ('documentos_admissao', 'nome_arquivo', '''y'''), ('premiacoes_pagamentos', 'valor_aprovado', '999'), ('premiacoes_regras', 'titulo', '''y'''),
               ('clinicas_partners_servicos', 'tipo_exame', '''y'''), ('clinicas_partners_horarios', 'ativo', 'false'), ('competencias_config', 'nome', '''y'''), ('beneficio_regras_elegibilidade', 'tempo_casa_minimo', '3')) x(t, c, v);
SELECT pg_temp.espera(pg_temp.linhas('DELETE FROM ' || t) >= 1, 'a tela que ja excluia continua: ' || t) FROM unnest(ARRAY['clinicas_partners_servicos', 'clinicas_partners_horarios', 'competencias_config', 'documentos']) t;
UPDATE periodos_aquisitivos SET dias_direito = 24 WHERE id = pg_temp.u('d5');
SELECT pg_temp.espera((SELECT dias_direito = 24 FROM periodos_aquisitivos), 'altera o periodo de ferias');
INSERT INTO faltas(empresa_id, colaborador_id, data, justificada) VALUES (pg_temp.u('a1'), pg_temp.u('c4'), '2026-05-04', false);
SELECT pg_temp.espera((SELECT faltas_periodo = 1 FROM periodos_aquisitivos WHERE id = pg_temp.u('d5')), 'falta lancada recalcula o periodo de ferias');
SELECT pg_temp.espera((sst_regimento_publicar(pg_temp.u('e7')) ->> 'ok')::boolean AND next_cnab_sequencial(pg_temp.u('a1'), '001') = 1 AND sst_cat_dashboard(pg_temp.u('a1')) IS NOT NULL
  AND (SELECT count(*) = 1 FROM notificar_divergencias_afdt(pg_temp.u('f9')) n(avisados, criticas, avisos) WHERE avisados = 2) AND (SELECT count(*) = 1 FROM sugerir_proxima_medida(pg_temp.u('c9'), pg_temp.u('a1')))
  AND (SELECT count(*) >= 0 FROM admin_list_pii_access(pg_temp.u('a1'))) AND (SELECT count(*) >= 0 FROM admin_list_pii_alerts(pg_temp.u('a1'))), 'funcoes do RH respondem');
SELECT pg_temp.espera(admissao_anexar_documento_rh(pg_temp.u('d3'), 'cpf', 'x', pg_temp.u('a1') || '/admissao/' || pg_temp.u('d3') || '/x.pdf', 1) IS NOT NULL AND assinar_aviso_ferias(pg_temp.u('d6'), repeat('a', 64), 'x', NULL, 'x') IS NOT NULL, 'anexa documento na admissao e assina o aviso de ferias');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM contrato_gerar_token_assinatura(pg_temp.u('fd'))) AND (SELECT count(*) = 1 FROM contrato_gerar_token_assinatura(pg_temp.u('fd'))), 'gera o link do contrato, e gera outro');

SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT 'papel: administrador';
SELECT pg_temp.espera((SELECT count(*) = 1 FROM automacao_logs) AND (SELECT count(*) = 1 FROM medidas_disciplinares_anexos) AND (SELECT count(*) = 3 FROM workflows_execucoes) AND (SELECT count(*) >= 0 FROM dp_slow_queries), 'le tudo, inclusive automacao e painel tecnico');
SELECT pg_temp.espera(pg_temp.linhas($$INSERT INTO bitrix24_sync_logs(tipo,direcao) VALUES ('x','x')$$) = 1, 'escreve no registro da integracao');

RESET ROLE;
SELECT pg_temp.espera((SELECT array_agg(user_id ORDER BY user_id) = ARRAY[pg_temp.u('1'), pg_temp.u('2')] FROM notificacoes WHERE entidade_id = pg_temp.u('f9')), 'divergencia do relogio avisa so o RH e o administrador');
SELECT pg_temp.espera((SELECT count(*) = 1 FROM ferias_audit_log WHERE entidade_id = pg_temp.u('d5') AND acao = 'UPDATE' AND usuario_id = pg_temp.u('2')
  AND dados_anteriores ->> 'dias_direito' = '30' AND dados_novos ->> 'dias_direito' = '24'), 'a mudanca no periodo de ferias fica no historico, com quem mudou, antes e depois');
SET LOCAL request.jwt.claims = '{"role":"service_role"}'; SET LOCAL ROLE service_role;
SELECT 'papel: servico';
SELECT pg_temp.espera((SELECT count(*) = 1 FROM medidas_disciplinares_anexos) AND (SELECT count(*) = 1 FROM premiacoes_pagamentos) AND next_cnab_sequencial(pg_temp.u('a1'), '237') = 1, 'integracoes continuam lendo e numerando');
RESET ROLE;
