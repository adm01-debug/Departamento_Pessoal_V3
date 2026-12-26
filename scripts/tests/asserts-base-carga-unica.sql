-- Provas da 20261227090000 sobre a estrutura real, com pessoas ficticias. Roda em BEGIN..ROLLBACK.
-- Uso: scripts/tests/ensaio-estrutura-real.sh <estrutura.sql>
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.recusa(cmd text, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE cmd; RAISE EXCEPTION 'nao recusou'; EXCEPTION WHEN OTHERS THEN
       IF SQLERRM = 'nao recusou' THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg || ' [' || SQLERRM || ']'; END $$;

-- CPFs ficticios com digito valido
CREATE TEMP TABLE pessoas AS SELECT jsonb_build_array(
  jsonb_build_object('ref','b1','situacao','ativo','dados', jsonb_build_object('id','00000000-0000-4000-8000-0000000000d1','bitrix_id','1','nome_completo','Chefe Teste',
    'cpf','529.982.247-25','nome_mae','Mae','data_admissao','2020-01-01','salario_base','5000','tipo_contrato','clt','cargo','Gerente','departamento','Vendas','matricula','10','email','Chefe@Teste.invalid'),
    'conta', jsonb_build_object('banco_nome','Banco','agencia','1','conta','2'),
    'contato_emergencia', jsonb_build_object('nome','Alguem','telefone','000')),
  jsonb_build_object('ref','b2','situacao','ativo','gestor_ref','b1','dados', jsonb_build_object('bitrix_id','2','nome_completo','So do Bitrix','email','setor@teste.invalid','estado_civil','')),
  jsonb_build_object('ref','b3','situacao','desligado','gestor_ref','nao existe','dados', jsonb_build_object('bitrix_id','3','nome_completo','Saiu Teste','email','setor@teste.invalid','matricula','10')),
  jsonb_build_object('ref','ruim cpf','situacao','ativo','dados', jsonb_build_object('nome_completo','Cpf Errado','cpf','12345678900')),
  jsonb_build_object('ref','ruim campo','situacao','ativo','dados', jsonb_build_object('nome_completo','Campo Errado','salario','1','status','ativo')),
  jsonb_build_object('ref','ruim data','situacao','ativo','dados', jsonb_build_object('nome_completo','Data Errada','data_admissao','31/31/2020')),
  jsonb_build_object('ref','dup a','situacao','ativo','dados', jsonb_build_object('nome_completo','Dup A','cpf','11144477735')),
  jsonb_build_object('ref','dup b','situacao','ativo','dados', jsonb_build_object('nome_completo','Dup B','cpf','111.444.777-35'))
) AS j;
CREATE TEMP TABLE antes AS SELECT (SELECT count(*) FROM colaboradores) c, (SELECT count(*) FROM audit_log) a, (SELECT count(*) FROM contas_bancarias) b;

SELECT pg_temp.espera(public.cpf_digitos_conferem('52998224725') AND NOT public.cpf_digitos_conferem('52998224724') AND NOT public.cpf_digitos_conferem('11111111111'), 'digito do CPF');

GRANT ALL ON pessoas, antes TO service_role;

-- arquivo do banco antigo
SET LOCAL ROLE service_role;
SELECT pg_temp.espera(fn_arquivar_people_hub('00000000-0000-4000-8000-0000000000a1','colaboradores','[{"id":"00000000-0000-4000-8000-0000000000d1","nome":"x"}]', now()) ->> 'novas' = '1', 'arquivo recebe a linha');
SELECT pg_temp.espera(fn_arquivar_people_hub('00000000-0000-4000-8000-0000000000a1','batidas_ponto','[{"id":"7","colaborador_id":"00000000-0000-4000-8000-0000000000d1","hora":"08:00"}]', now()) ->> 'novas' = '1', 'ponto antigo vai para o arquivo');
SELECT pg_temp.espera(fn_arquivar_people_hub('00000000-0000-4000-8000-0000000000a1','batidas_ponto','[{"id":"7","colaborador_id":"00000000-0000-4000-8000-0000000000d1","hora":"09:00"}]', now())
  @> '{"novas":0,"diferentes_do_arquivo":1}', 'repetir nao duplica nem troca a linha original');
SELECT pg_temp.recusa($$SELECT fn_arquivar_people_hub('00000000-0000-4000-8000-0000000000a1','system_config','[{"id":"1"}]', now())$$, 'configuracao do sistema antigo nao entra');
RESET ROLE;
SELECT pg_temp.recusa('DELETE FROM legado_people_hub', 'arquivo nao se apaga');
SELECT pg_temp.recusa($$UPDATE legado_people_hub SET linha='{}'$$, 'linha original nao muda');
SELECT pg_temp.recusa('TRUNCATE legado_people_hub', 'arquivo nao se esvazia');
SELECT pg_temp.espera((SELECT count(*) FROM batidas_ponto) = 0, 'nada entrou em batidas_ponto');

-- ensaio nao grava
SET LOCAL ROLE service_role;
CREATE TEMP TABLE ensaio AS SELECT fn_importar_pessoas_carga_unica('00000000-0000-4000-8000-0000000000a1',(SELECT j FROM pessoas), ARRAY['00000000-0000-4000-8000-0000000000c9']::uuid[]) r;
SELECT pg_temp.espera((SELECT count(*) FROM colaboradores) = (SELECT c FROM antes) AND (SELECT count(*) FROM audit_log) = (SELECT a FROM antes), 'ensaio desfaz tudo');
SELECT 'ensaio: ' || (r - 'problemas')::text FROM ensaio;
SELECT 'problema: ' || p::text FROM ensaio, jsonb_array_elements(r -> 'problemas') p;
-- grava
CREATE TEMP TABLE carga AS SELECT fn_importar_pessoas_carga_unica('00000000-0000-4000-8000-0000000000a1',(SELECT j FROM pessoas), ARRAY['00000000-0000-4000-8000-0000000000c9']::uuid[], true) r;
SELECT pg_temp.espera((SELECT r - 'ids' - 'gravado' FROM carga) = (SELECT r - 'gravado' FROM ensaio), 'ensaio e carga dao o mesmo resultado');
SELECT pg_temp.espera((SELECT r FROM carga) @> '{"novas":3,"completas":1,"incompletas":2,"bloqueadas":5,"arquivadas":1}', 'contagens');
RESET ROLE;
SELECT pg_temp.espera((SELECT status='ativo' AND NOT cadastro_incompleto AND cpf='52998224725' AND matricula IS NULL AND id='00000000-0000-4000-8000-0000000000d1' FROM colaboradores WHERE bitrix_id='1'), 'completo entra ativo, mantem o id e a matricula repetida fica vazia');
SELECT pg_temp.espera((SELECT status='pendente' AND cadastro_incompleto AND tipo_contrato IS NULL AND estado_civil IS NULL AND jornada_semanal IS NULL AND tipo_conta IS NULL AND nacionalidade IS NULL AND email IS NULL AND supervisor_id='00000000-0000-4000-8000-0000000000d1' FROM colaboradores WHERE bitrix_id='2'), 'incompleto: sem CLT, sem estado civil, sem 44 h, com gestor');
SELECT pg_temp.espera((SELECT status='desligado' FROM colaboradores WHERE bitrix_id='3'), 'desligado entra desligado');
SELECT pg_temp.espera((SELECT status='desligado' AND cpf IS NULL AND metadata->'antes_do_arquivo'->>'cpf'='33333333333' FROM colaboradores WHERE id='00000000-0000-4000-8000-0000000000c9'), 'exemplo arquivado libera o CPF e guarda o valor');
SELECT pg_temp.espera((SELECT count(*)=1 AND bool_and(tipo_conta IS NULL) FROM contas_bancarias WHERE colaborador_id='00000000-0000-4000-8000-0000000000d1'), 'conta vai para contas_bancarias');
SELECT pg_temp.espera((SELECT agencia IS NULL AND conta IS NULL FROM colaboradores WHERE bitrix_id='1'), 'conta nao fica no cadastro');
SELECT pg_temp.espera((SELECT count(*)=2 FROM legado_people_hub WHERE colaborador_id='00000000-0000-4000-8000-0000000000d1'), 'arquivo ligado a pessoa');
-- repetir
SET LOCAL ROLE service_role;
SELECT pg_temp.espera((SELECT fn_importar_pessoas_carga_unica('00000000-0000-4000-8000-0000000000a1',(SELECT j FROM pessoas), ARRAY['00000000-0000-4000-8000-0000000000c9']::uuid[], true)) @> '{"novas":0,"atualizadas":0,"iguais":3,"arquivadas":0,"conferencias_pendentes":0}', 'repetir nao muda nada');
-- origem com valor diferente vira conferencia; vazio e preenchido
SELECT pg_temp.espera((SELECT fn_importar_pessoas_carga_unica('00000000-0000-4000-8000-0000000000a1','[{"ref":"b1","situacao":"ativo","dados":{"bitrix_id":"1","nome_completo":"Chefe Teste","cargo":"Diretor","rg":"99"}}]','{}',true)) @> '{"novas":0,"atualizadas":1,"conferencias_pendentes":1}', 'diferenca vira conferencia e vazio e preenchido');
SELECT pg_temp.espera((SELECT fn_importar_pessoas_carga_unica('00000000-0000-4000-8000-0000000000a1','[{"ref":"b9","situacao":"ativo","dados":{"bitrix_id":"9","nome_completo":"Outro","cpf":"52998224725"}}]','{}',true)) @> '{"novas":0,"bloqueadas":1}', 'mesmo CPF com outro codigo do Bitrix nao grava');
SELECT pg_temp.espera((SELECT fn_importar_pessoas_carga_unica('00000000-0000-4000-8000-0000000000a1','[]','{00000000-0000-4000-8000-0000000000d1}',true)) @> '{"arquivadas":0}', 'pessoa do Bitrix nao pode ser arquivada como exemplo');
RESET ROLE;
SELECT pg_temp.espera((SELECT cargo='Gerente' AND rg='99' FROM colaboradores WHERE bitrix_id='1'), 'o que estava preenchido nao foi trocado');
SELECT 'situacao: ' || nome_completo || ' falta ' || falta_para_ativar::text || ' completar ' || falta_completar::text FROM vw_colaboradores_situacao_cadastro WHERE empresa_id='00000000-0000-4000-8000-0000000000a1' AND cadastro_incompleto;

-- conferencia: so RH, com quem e quando
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
SET LOCAL ROLE authenticated;
SELECT pg_temp.espera((SELECT count(*)=0 FROM colaboradores_conferencia) AND (SELECT count(*)=0 FROM legado_people_hub), 'gestor nao ve conferencia nem arquivo');
RESET ROLE;
CREATE TEMP TABLE alvo AS SELECT id FROM colaboradores_conferencia WHERE campo='cargo'; GRANT SELECT ON alvo TO authenticated;
SET LOCAL ROLE authenticated;
SELECT pg_temp.recusa('SELECT colaborador_conferencia_resolver((SELECT id FROM alvo), ''carga'')', 'gestor nao confere cadastro');
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT pg_temp.espera((SELECT count(*)=1 FROM colaboradores_conferencia) AND (SELECT count(*)=2 FROM legado_people_hub), 'RH ve conferencia e arquivo');
SELECT pg_temp.recusa('SELECT colaborador_conferencia_resolver((SELECT id FROM alvo), ''inventada'')', 'origem que nao existe e recusada');
SELECT pg_temp.espera(colaborador_conferencia_resolver((SELECT id FROM alvo), 'carga', NULL, 'confirmado') @> '{"aplicado_no_cadastro":true}', 'RH escolhe');
SELECT pg_temp.espera((SELECT situacao='resolvida' AND valor_escolhido='Diretor' AND escolhido_por='00000000-0000-4000-8000-000000000002' AND escolhido_em IS NOT NULL AND escolhido_por_email='rh@teste.invalid' FROM colaboradores_conferencia), 'fica quem escolheu e quando');
SELECT pg_temp.espera((SELECT cargo='Diretor' FROM colaboradores WHERE bitrix_id='1'), 'a escolha vai para o cadastro');
SELECT pg_temp.recusa('SELECT colaborador_conferencia_resolver((SELECT id FROM alvo), ''dp'')', 'conferencia resolvida nao muda');
RESET ROLE;
SELECT pg_temp.recusa('DELETE FROM colaboradores_conferencia', 'conferencia nao se apaga');
SET LOCAL request.jwt.claims='';

-- divergencias do ponto
SET LOCAL session_replication_role=replica;
INSERT INTO afdt_importacoes(id, empresa_id, tipo, nome_arquivo) VALUES ('00000000-0000-4000-8000-00000000af00','00000000-0000-4000-8000-0000000000a1','AFDT','teste.txt');
INSERT INTO afdt_divergencias(id,importacao_id,empresa_id,colaborador_id,tipo,data_hora_afdt,pis) VALUES
 ('00000000-0000-4000-8000-00000000af01','00000000-0000-4000-8000-00000000af00','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c4','sem_batida','2026-12-01 08:00-03',NULL),
 ('00000000-0000-4000-8000-00000000af02','00000000-0000-4000-8000-00000000af00','00000000-0000-4000-8000-0000000000a1',NULL,'sem_colaborador',NULL,'12345678901'),
 ('00000000-0000-4000-8000-00000000af03','00000000-0000-4000-8000-00000000af00','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c4','duplicado',NULL,NULL);
SET LOCAL session_replication_role=origin;
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated"}';
SET LOCAL ROLE authenticated;
SELECT pg_temp.recusa($$SELECT resolver_divergencia_afdt('00000000-0000-4000-8000-00000000af03')$$, 'usuario comum nao resolve divergencia');
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT resolver_divergencia_afdt('00000000-0000-4000-8000-00000000af03', 'visto');
SELECT associar_pis_colaborador_afdt('00000000-0000-4000-8000-00000000af02','00000000-0000-4000-8000-0000000000c4');
SELECT pg_temp.espera(criar_batida_da_divergencia_afdt('00000000-0000-4000-8000-00000000af01','entrada') IS NOT NULL, 'divergencia vira batida');
SELECT pg_temp.recusa($$SELECT criar_batida_da_divergencia_afdt('00000000-0000-4000-8000-00000000af01','entrada')$$, 'a mesma divergencia nao vira duas batidas');
RESET ROLE;
SELECT pg_temp.espera((SELECT count(*)=3 AND bool_and(usuario_id='00000000-0000-4000-8000-000000000002') FROM trilha_auditoria_ponto WHERE acao IN ('divergencia_afdt_resolvida','pis_associado_via_afdt','batida_criada_via_afdt')), 'a trilha registra quem resolveu as tres');
SELECT pg_temp.espera((SELECT dados_novos::text NOT LIKE '%12345678901%' FROM trilha_auditoria_ponto WHERE acao='pis_associado_via_afdt'), 'trilha sem o numero do PIS');
SELECT pg_temp.espera((SELECT bool_and(empresa_id='00000000-0000-4000-8000-0000000000a1') FROM audit_log_unified WHERE source_table='trilha_auditoria_ponto'), 'trilha unificada com a empresa');
