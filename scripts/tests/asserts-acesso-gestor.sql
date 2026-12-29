-- Provas de acesso por papel sobre a estrutura real, com dados ficticios. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
-- so as colunas dadas e que existem; o resto fica com o valor padrao
CREATE FUNCTION pg_temp.semeia(_t text, _j jsonb) RETURNS void LANGUAGE plpgsql AS $$
DECLARE c text; BEGIN
  SELECT string_agg(quote_ident(k), ',') INTO c FROM jsonb_object_keys(_j) k
   WHERE EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = ('public.' || _t)::regclass AND a.attname = k AND NOT a.attisdropped);
  EXECUTE format('INSERT INTO public.%1$I (%2$s) SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)', _t, c) USING _j;
END $$;
SET LOCAL session_replication_role=replica;
INSERT INTO registros_ponto(empresa_id,colaborador_id,data,entrada_1) VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','2026-12-01','08:00');
INSERT INTO batidas_ponto(empresa_id,colaborador_id,data,hora,ordem,tipo) VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','2026-12-01','08:00',1,'entrada');
SELECT pg_temp.semeia('ajustes_ponto','{"id":"00000000-0000-4000-8000-0000000000e1","colaborador_id":"00000000-0000-4000-8000-0000000000c9","registro_ponto_id":"00000000-0000-4000-8000-0000000000e2","status":"pendente","tipo":"x","motivo":"x","campo":"x","campo_alterado":"x","valor_novo":"x","created_at":"2026-12-01","updated_at":"2026-12-01"}');
INSERT INTO faltas(empresa_id,colaborador_id,data,tipo,cid) VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','2026-12-02','atestado_medico','Z00');
INSERT INTO cargos(id,empresa_id,nome,salario_base) VALUES ('00000000-0000-4000-8000-0000000000ca','00000000-0000-4000-8000-0000000000a1','Gerente',9000);
UPDATE colaboradores SET cargo_id='00000000-0000-4000-8000-0000000000ca' WHERE id='00000000-0000-4000-8000-0000000000c9';
INSERT INTO storage.buckets(id,name) SELECT x,x FROM unnest(ARRAY['documentos','documentos-colaboradores','afastamentos','ferias-avisos','comprovantes-despesas','sst-programas']) x ON CONFLICT DO NOTHING;
INSERT INTO storage.objects(bucket_id,name) VALUES
 ('documentos','00000000-0000-4000-8000-0000000000a1/00000000-0000-4000-8000-0000000000c9/rg.pdf'),
 ('documentos','00000000-0000-4000-8000-0000000000a1/00000000-0000-4000-8000-0000000000c4/rg.pdf'),
 ('afastamentos','00000000-0000-4000-8000-0000000000a1/x/atestado.pdf'),
 ('sst-programas','00000000-0000-4000-8000-0000000000a1/pgr.pdf');
INSERT INTO onboarding_colaborador(id,colaborador_id) VALUES ('00000000-0000-4000-8000-0000000000b0','00000000-0000-4000-8000-0000000000c9');
SELECT pg_temp.semeia('onboarding_tarefas','{"id":"00000000-0000-4000-8000-0000000000b2","onboarding_id":"00000000-0000-4000-8000-0000000000b0","titulo":"x","status":"pendente","created_at":"2026-12-01","updated_at":"2026-12-01","ordem":1,"obrigatoria":false,"concluida":false,"responsavel_tipo":"rh","categoria":"x"}');
SELECT pg_temp.semeia('pcs_planos','{"id":"00000000-0000-4000-8000-0000000000b3","empresa_id":"00000000-0000-4000-8000-0000000000a1","nome":"P","created_by":"00000000-0000-4000-8000-000000000002","created_at":"2026-12-01","updated_at":"2026-12-01"}');
INSERT INTO notificacoes(user_id,empresa_id,tipo,titulo,mensagem) VALUES ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-0000000000a1','info','aviso do RH','x');
SELECT pg_temp.semeia('despesas','{"id":"00000000-0000-4000-8000-0000000000b4","empresa_id":"00000000-0000-4000-8000-0000000000a1","colaborador_id":"00000000-0000-4000-8000-0000000000c4","descricao":"x","categoria":"x","valor":10,"data":"2026-12-01","data_despesa":"2026-12-01","tipo":"outro","status":"pendente","created_at":"2026-12-01","updated_at":"2026-12-01"}');
SELECT pg_temp.semeia('despesas','{"id":"00000000-0000-4000-8000-0000000000b5","empresa_id":"00000000-0000-4000-8000-0000000000a1","colaborador_id":"00000000-0000-4000-8000-0000000000c9","descricao":"x","categoria":"x","valor":10,"data":"2026-12-01","data_despesa":"2026-12-01","tipo":"outro","status":"pendente","created_at":"2026-12-01","updated_at":"2026-12-01"}');
SELECT pg_temp.semeia('dependentes','{"id":"00000000-0000-4000-8000-0000000000b6","colaborador_id":"00000000-0000-4000-8000-0000000000c4","nome":"Filho","parentesco":"filho","created_at":"2026-12-01"}');
INSERT INTO registros_ponto(empresa_id,colaborador_id,data,entrada_1) VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c4','2026-12-03','09:00');
SELECT pg_temp.semeia('medidas_disciplinares','{"id":"00000000-0000-4000-8000-0000000000b8","empresa_id":"00000000-0000-4000-8000-0000000000a1","colaborador_id":"00000000-0000-4000-8000-0000000000c4","tipo":"advertencia_verbal","gravidade":"leve","motivo":"x","descricao":"x","status_workflow":"aplicada","data_ocorrencia":"2026-12-01","data_aplicacao":"2026-12-01","data_fato":"2026-12-01"}');
SELECT pg_temp.semeia('medidas_disciplinares','{"id":"00000000-0000-4000-8000-0000000000b9","empresa_id":"00000000-0000-4000-8000-0000000000a1","colaborador_id":"00000000-0000-4000-8000-0000000000c4","tipo":"advertencia_verbal","gravidade":"leve","motivo":"x","descricao":"x","status_workflow":"aplicada","data_ocorrencia":"2026-12-03","data_aplicacao":"2026-12-03","data_fato":"2026-12-03"}');
INSERT INTO storage.objects(bucket_id,name) VALUES ('comprovantes-despesas','00000000-0000-4000-8000-0000000000a1/00000000-0000-4000-8000-0000000000b5/nota.pdf');
SELECT pg_temp.semeia('parametros_sistema','{"empresa_id":"00000000-0000-4000-8000-0000000000a1","nome":"comissao.percentual_padrao","valor":"4"}');
SELECT pg_temp.semeia('parametros_sistema','{"empresa_id":"00000000-0000-4000-8000-0000000000a1","nome":"outro","valor":"x"}');
CREATE FUNCTION pg_temp.recusa(cmd text, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE cmd; RAISE EXCEPTION 'nao recusou'; EXCEPTION WHEN OTHERS THEN
       IF SQLERRM = 'nao recusou' THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
-- o gestor tem auditoria.read, que abre outras telas dele; a trilha com valores continua so do RH
INSERT INTO permissions(role,resource,action,allowed) SELECT r,'auditoria','read',true FROM unnest(ARRAY['gestor','rh']::app_role[]) r ON CONFLICT DO NOTHING;
INSERT INTO audit_log_unified(source_table,empresa_id,action,payload) VALUES ('app','00000000-0000-4000-8000-0000000000a1','UPDATE','{"campo":"ficticio"}');
INSERT INTO audit_log_unified_archive SELECT * FROM audit_log_unified;
SET LOCAL session_replication_role=origin;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SELECT 'papel: gestor';
SELECT pg_temp.espera((SELECT count(*)=1 AND bool_and(user_id=auth.uid()) FROM colaboradores), 'tabela de colaboradores: so a propria linha');
SELECT pg_temp.espera((SELECT count(*)=3 FROM v_colaboradores_pii_projetada), 'lista a equipe');
SELECT pg_temp.espera((SELECT nome_completo='Outro Ficticio' AND cargo='Vendedor' AND departamento='Vendas' FROM v_colaboradores_pii_projetada WHERE id='00000000-0000-4000-8000-0000000000c9'), 've nome, cargo e setor');
SELECT pg_temp.espera((SELECT cpf_proj='***.***.**-****' AND pis_proj='***********' AND salario_proj IS NULL AND conta IS NULL AND agencia IS NULL AND pix_chave IS NULL AND rg IS NULL AND cpf_last4 IS NULL AND cpf_hash IS NULL AND data_nascimento IS NULL AND nome_mae IS NULL AND celular IS NULL FROM v_colaboradores_pii_projetada WHERE id='00000000-0000-4000-8000-0000000000c9'), 'sem CPF, PIS, salario, conta, PIX, RG, nascimento e telefone');
SELECT pg_temp.espera((SELECT array_agg(k ORDER BY k) <@ ARRAY['id','empresa_id','user_id','nome_completo','nome_social','foto_url','matricula','email_corporativo','status','cargo','cargo_id','departamento','supervisor_id','gestor_ferias_id','time_id','unidade','local_trabalho','local_trabalho_id','data_admissao','data_desligamento','jornada_id','jornada_semanal','jornada_horas_mensais','horario_entrada','horario_saida','intervalo_minutos','created_at','updated_at','version']
   FROM colaboradores_visiveis() c, jsonb_each(to_jsonb(c)) e(k,v) WHERE c.id='00000000-0000-4000-8000-0000000000c9' AND v<>'null'), 'nenhuma outra coluna sai preenchida');
SELECT pg_temp.espera((SELECT cpf_proj='11111111111' FROM v_colaboradores_pii_projetada WHERE user_id=auth.uid()), 've o proprio cadastro inteiro');
SELECT pg_temp.espera((SELECT count(*)=0 FROM registros_ponto) AND (SELECT count(*)=0 FROM batidas_ponto) AND (SELECT count(*)=0 FROM ajustes_ponto), 'nao le direto o ponto nem os ajustes da equipe');
SELECT pg_temp.espera((SELECT count(*)=0 FROM vw_batidas_dia) AND (SELECT count(*)=0 FROM vw_folha_ponto_mensal) AND (SELECT total_colaboradores=3 FROM vw_dashboard_time), 'visoes do ponto: nada da equipe; o total de pessoas continua');
SELECT pg_temp.espera((SELECT count(*)=0 FROM faltas), 'nao ve atestado');
SELECT pg_temp.espera((SELECT count(*)=0 FROM cargos) AND (SELECT count(*)=1 FROM cargos_publicos), 'nome do cargo sim, salario de referencia nao');
SELECT pg_temp.espera((SELECT array_agg(bucket_id ORDER BY bucket_id)=ARRAY['comprovantes-despesas','sst-programas'] FROM storage.objects), 'nao abre arquivo de pessoa; abre comprovante que aprova');
SELECT pg_temp.espera((SELECT count(*)=1 FROM onboarding_tarefas), 've as tarefas de integracao da equipe');
SELECT pg_temp.espera((SELECT count(*)=0 FROM notificacoes), 'nao le aviso de outra pessoa');
SELECT pg_temp.recusa($$SELECT aplicar_medida_folha_ponto('00000000-0000-4000-8000-0000000000b9')$$, 'nao aplica medida na folha');
SELECT pg_temp.recusa($$SELECT pcs_simular_impacto('00000000-0000-4000-8000-0000000000b3',0)$$, 'nao simula a folha');
SELECT pg_temp.espera((SELECT count(*)=0 FROM pcs_grades_mercado('00000000-0000-4000-8000-0000000000b3')), 'nao ve faixa salarial');
SELECT pg_temp.espera(get_indicadores_pessoal('00000000-0000-4000-8000-0000000000a1') IS NOT NULL, 've indicadores da equipe');
SELECT pg_temp.recusa('DELETE FROM registros_ponto', 'nao apaga registro de ponto');
SELECT pg_temp.espera((SELECT count(*)=3 FROM colaboradores_publicos), 'diretorio');
SELECT pg_temp.espera(tem_permissao(auth.uid(),'auditoria','read') AND (SELECT count(*)=0 FROM audit_log_unified) AND (SELECT count(*)=0 FROM audit_log_unified_archive), 'trilha com valores: nao ve, mesmo com auditoria.read');

SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT 'papel: RH';
SELECT pg_temp.espera((SELECT count(*)=3 FROM colaboradores) AND (SELECT cpf_proj='33333333333' AND salario_proj=3000 AND conta='3' FROM v_colaboradores_pii_projetada WHERE id='00000000-0000-4000-8000-0000000000c9'), 've CPF, salario e conta');
SELECT pg_temp.espera((SELECT count(*)=1 FROM faltas) AND (SELECT count(*)=1 FROM cargos) AND (SELECT count(*)=5 FROM storage.objects) AND (SELECT count(*)=2 FROM registros_ponto), 've atestado, cargo, arquivos e ponto');
SELECT pg_temp.espera((SELECT count(*)>=1 FROM audit_log_unified) AND (SELECT count(*)>=1 FROM audit_log_unified_archive), 'le a trilha');
SELECT pg_temp.espera((SELECT count(*)=3 FROM rpc_colaboradores_rh('00000000-0000-4000-8000-0000000000a1')), 'funcao do RH');
SELECT pg_temp.espera(aplicar_medida_folha_ponto('00000000-0000-4000-8000-0000000000b9') IS NOT NULL, 'aplica medida na folha');
-- decidir despesa pede o login ligado a um cadastro; so aqui, para nao mudar as contagens
SAVEPOINT rh_ligado; RESET ROLE; INSERT INTO public.colaboradores(id,empresa_id,user_id,nome_completo,cpf,nome_mae,data_admissao,cargo,departamento,salario_base,status) VALUES ('00000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-000000000002','RH Ficticio','77777777777','Mae','2020-01-01','Analista','RH',4000,'ativo'); SET LOCAL ROLE authenticated;
SELECT pg_temp.espera(medida_arquivar('00000000-0000-4000-8000-0000000000b8','x') @> '{"ok":true}' AND (aprovar_despesa('00000000-0000-4000-8000-0000000000b5')).status='aprovado', 'arquiva medida e aprova despesa'); ROLLBACK TO rh_ligado;
SELECT pg_temp.espera(pcs_simular_impacto('00000000-0000-4000-8000-0000000000b3',0) IS NOT NULL AND (SELECT count(*)=1 FROM notificacoes), 'simula o plano de cargos e le os proprios avisos');
SAVEPOINT d; UPDATE colaboradores SET status='desligado', data_desligamento=current_date WHERE id='00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.espera((SELECT status='desligado' FROM colaboradores WHERE id='00000000-0000-4000-8000-0000000000c9'), 'desliga pelo cadastro'); ROLLBACK TO d;
SELECT pg_temp.espera((SELECT count(*)=1 FROM comissao_percentual_vigente('00000000-0000-4000-8000-0000000000a1','padrao')), 'le o padrao de comissao');
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';
SELECT 'papel: administrador';
SELECT pg_temp.espera((SELECT count(*)=3 FROM colaboradores) AND (SELECT count(*)=1 FROM faltas) AND (SELECT count(*)=5 FROM storage.objects), 've tudo');
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SELECT 'papel: usuario comum';
SELECT pg_temp.espera((SELECT count(*)=1 AND bool_and(salario_proj=2000) FROM v_colaboradores_pii_projetada) AND (SELECT count(*)=1 FROM colaboradores_publicos), 've so a si mesmo');
SELECT pg_temp.espera((SELECT count(*)=1 AND bool_and(sou_o_colaborador(colaborador_id)) FROM registros_ponto) AND (SELECT count(*)=0 FROM ajustes_ponto) AND (SELECT count(*)=0 FROM faltas) AND (SELECT count(*)=0 FROM cargos), 'ponto so o proprio; ajuste, atestado e salario de cargo de outros, nao');
SELECT pg_temp.espera((SELECT count(*)=1 FROM dependentes) AND (SELECT count(*)=0 FROM notificacoes), 've os proprios dependentes e nao le aviso de outra pessoa');
SELECT pg_temp.recusa($$SELECT aprovar_despesa('00000000-0000-4000-8000-0000000000b4')$$, 'nao aprova a propria despesa');
SELECT pg_temp.recusa($$SELECT get_indicadores_pessoal('00000000-0000-4000-8000-0000000000a1')$$, 'nao ve indicadores de todos');
SELECT pg_temp.recusa($$SELECT * FROM comissao_percentual_vigente('00000000-0000-4000-8000-0000000000a1','padrao')$$, 'nao le o padrao de comissao pela funcao');
SELECT pg_temp.espera((SELECT count(*)=0 FROM parametros_sistema WHERE nome LIKE 'comissao.%') AND (SELECT count(*)=1 FROM parametros_sistema), 'nem pela tabela; os outros parametros continuam');
SELECT pg_temp.recusa($$SELECT pcs_simular_impacto('00000000-0000-4000-8000-0000000000b3',0)$$, 'nao simula a folha');
SELECT pg_temp.recusa('UPDATE registros_ponto SET entrada_1=''08:00''', 'nao altera o proprio resumo do dia');
WITH d AS (UPDATE despesas SET comprovante_url='x' RETURNING 1) SELECT pg_temp.espera((SELECT count(*)=1 FROM d), 'anexa comprovante na propria despesa pendente');
SELECT pg_temp.recusa($$UPDATE despesas SET valor=99999$$, 'nao muda o valor da propria despesa');
SELECT pg_temp.recusa($$UPDATE despesas SET aprovado_por=auth.uid(), observacoes_aprovador='x'$$, 'nao escreve na aprovacao');
SELECT pg_temp.recusa($$SELECT aplicar_medida_folha_ponto('00000000-0000-4000-8000-0000000000b9')$$, 'nao aplica medida na folha');
SELECT pg_temp.recusa($$SELECT medida_arquivar('00000000-0000-4000-8000-0000000000b8','x')$$, 'nao arquiva medida disciplinar');
SELECT pg_temp.espera((SELECT count(*)=2 FROM storage.objects) , 'abre so o proprio documento e o programa de SST');
INSERT INTO storage.objects(bucket_id,name) VALUES ('documentos','00000000-0000-4000-8000-0000000000a1/00000000-0000-4000-8000-0000000000c4/novo.pdf');
DO $$ BEGIN INSERT INTO storage.objects(bucket_id,name) VALUES ('documentos','00000000-0000-4000-8000-0000000000a1/00000000-0000-4000-8000-0000000000c9/novo.pdf'); RAISE EXCEPTION 'FALHOU: enviou na pasta de colega'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT 'ok: envia o proprio documento e nao o de colega';
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated"}';
SELECT 'papel: RH de outra empresa';
SELECT pg_temp.espera((SELECT count(*)=0 FROM colaboradores) AND (SELECT count(*)=0 FROM v_colaboradores_pii_projetada) AND (SELECT count(*)=0 FROM colaboradores_publicos) AND (SELECT count(*)=0 FROM cargos_publicos) AND (SELECT count(*)=0 FROM storage.objects), 'nao ve nada desta empresa');
RESET ROLE; SET LOCAL request.jwt.claims='{"role":"service_role"}'; SET LOCAL ROLE service_role;
SELECT 'papel: servico';
SELECT pg_temp.espera((SELECT count(*)=3 AND bool_and(cpf_proj ~ '^[0-9]+$') FROM v_colaboradores_pii_projetada) AND (SELECT count(*)=3 FROM colaboradores_publicos), 'integracoes continuam lendo');
RESET ROLE; SET LOCAL request.jwt.claims='{"role":"anon"}'; SET LOCAL ROLE anon;
DO $$ BEGIN PERFORM * FROM public.colaboradores_publicos; RAISE EXCEPTION 'FALHOU: visitante leu'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
DO $$ BEGIN PERFORM * FROM public.v_colaboradores_pii_projetada; RAISE EXCEPTION 'FALHOU: visitante leu'; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT 'ok: visitante sem sessao nao le';
RESET ROLE;
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"service_role"}';
GRANT SELECT ON public.colaboradores_publicos TO dp_mcp_role; GRANT USAGE ON SCHEMA public TO dp_mcp_role;
SET LOCAL ROLE dp_mcp_role;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM public.colaboradores_publicos) THEN RAISE EXCEPTION 'FALHOU: outro usuario do banco leu o diretorio'; END IF; EXCEPTION WHEN insufficient_privilege THEN NULL; END $$;
SELECT 'ok: outro usuario do banco nao le o diretorio, nem fingindo a sessao';
RESET ROLE;
