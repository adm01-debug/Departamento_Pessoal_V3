-- Provas da 20261227110000 sobre a estrutura real, com dados ficticios. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
-- o que o consumidor entende: o de definido_em mais novo, a partir de vigencia_inicio
CREATE FUNCTION pg_temp.champions(_c uuid, _d date) RETURNS numeric LANGUAGE sql AS $$
  SELECT (dados ->> 'percentual')::numeric FROM outbox WHERE tipo = 'comissao.percentual.definido'
     AND ids ->> 'dp_colaborador_id' = _c::text AND (dados ->> 'vigencia_inicio')::date <= _d ORDER BY dados ->> 'definido_em' DESC LIMIT 1 $$;
-- igual ao DP em todos os dias da janela
CREATE FUNCTION pg_temp.bate(_c uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT bool_and(pg_temp.champions(_c, d::date) = (SELECT percentual FROM comissao_resolver('00000000-0000-4000-8000-0000000000a1', _c, d::date)))
    FROM generate_series(current_date, current_date + 120, interval '1 day') d $$;
-- fecha a transacao logica: dispara os gatilhos adiados
CREATE FUNCTION pg_temp.fecha() RETURNS void LANGUAGE plpgsql AS $$ BEGIN
  SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED; PERFORM set_config('dp.comissao_publicada', '', true); END $$;
\set c '\'00000000-0000-4000-8000-0000000000c4\''
\set o '\'00000000-0000-4000-8000-0000000000c9\''
\set e '\'00000000-0000-4000-8000-0000000000a1\''
SET LOCAL session_replication_role=replica;
INSERT INTO evento_destinos(nome,url,tipos,segredo_env,ativo) VALUES ('champions.teste','http://127.0.0.1:1/c',ARRAY['comissao.percentual.definido'],'PROMO_EVENTOS_TESTE',true);
INSERT INTO cargos(id,empresa_id,nome) VALUES ('00000000-0000-4000-8000-0000000000ca',:e,'Vendedor');
SET LOCAL session_replication_role=origin;
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}';

SELECT 'publicados: '||comissao_publicar_todos(:e, current_date); SELECT pg_temp.fecha();
SELECT pg_temp.espera((SELECT count(*)=3 FROM outbox WHERE tipo='comissao.percentual.definido') AND pg_temp.bate(:c), 'carga inicial: um por pessoa, com o padrao');
SELECT salvar_comissao_regra(:e,'cargo','00000000-0000-4000-8000-0000000000ca',5,current_date+30,'cargo'); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:c) AND pg_temp.bate(:o) AND pg_temp.champions(:c,current_date+30)=5 AND pg_temp.champions(:c,current_date+29)=4, 'regra futura do cargo chega a todos do cargo');
SELECT salvar_comissao_regra(:e,'colaborador',:c,7,current_date+10,'pessoa'); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:c) AND pg_temp.champions(:c,current_date+40)=7 AND pg_temp.champions(:o,current_date+40)=5, 'excecao da pessoa vence o cargo e nao afeta colega');
SELECT encerrar_comissao_regra((SELECT id FROM comissao_regras WHERE colaborador_id=:c), current_date+20); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:c) AND pg_temp.champions(:c,current_date+20)=7 AND pg_temp.champions(:c,current_date+21)=4 AND pg_temp.champions(:c,current_date+30)=5, 'encerrar volta ao padrao e mantem a regra futura do cargo');
SELECT salvar_comissao_regra(:e,'colaborador',:c,9,current_date+50,'futura'); SELECT pg_temp.fecha();
SELECT arquivar_comissao_regra((SELECT id FROM comissao_regras WHERE colaborador_id=:c AND percentual=9)); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:c) AND pg_temp.champions(:c,current_date+60)=5, 'cancelar a regra futura desfaz');
SELECT salvar_comissao_percentual(:e,'padrao',3); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:c) AND pg_temp.bate(:o) AND pg_temp.champions(:c,current_date)=3 AND pg_temp.champions(:c,current_date+30)=5, 'padrao novo nao apaga as regras futuras');
UPDATE colaboradores SET cargo='Estoquista' WHERE id=:o; SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:o) AND pg_temp.champions(:o,current_date+40)=3, 'troca de cargo');
CREATE TEMP TABLE n AS SELECT count(*) q FROM outbox;
UPDATE colaboradores SET telefone='1' WHERE id=:o; UPDATE colaboradores SET status='ferias' WHERE id=:o; SELECT pg_temp.fecha();
SELECT pg_temp.espera((SELECT count(*) FROM outbox WHERE tipo='comissao.percentual.definido')=(SELECT q FROM n), 'mudanca que nao mexe em comissao nao avisa');
SELECT pg_temp.espera((SELECT count(*)=count(DISTINCT chave_unica) AND count(DISTINCT chave_unica)=count(DISTINCT dados->>'definido_em') FROM outbox WHERE tipo='comissao.percentual.definido'), 'chave e definido_em sem repeticao');
SELECT pg_temp.espera((SELECT bool_and(ids ? 'dp_colaborador_id' AND dados ?& ARRAY['percentual','vigencia_inicio','origem','definido_em'] AND jsonb_typeof(dados->'percentual')='number'
  AND (SELECT count(*) FROM jsonb_object_keys(dados))=4 AND dados->>'origem' IN ('pessoa','cargo','padrao_empresa','padrao_sistema')) FROM outbox WHERE tipo='comissao.percentual.definido'), 'formato do contrato v1');
-- acerto de quem saiu, e passado preservado de quem trocou de cargo
SAVEPOINT p0;
SET LOCAL session_replication_role=replica; DELETE FROM outbox; DELETE FROM comissao_regras; DELETE FROM comissao_percentual_historico; SET LOCAL session_replication_role=origin;
SELECT comissao_publicar_todos(:e,'2020-01-01'); SELECT pg_temp.fecha();
UPDATE colaboradores SET status='desligado', data_desligamento=current_date-5 WHERE id=:c; SELECT pg_temp.fecha();
SELECT salvar_comissao_regra(:e,'cargo','00000000-0000-4000-8000-0000000000ca',6,GREATEST(current_date-20,date_trunc('month',current_date)::date),'x'); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.champions(:c,current_date-10)=6, 'desligado recebe a mudanca que vale antes da saida');
UPDATE colaboradores SET status='ativo', data_desligamento=NULL, cargo='Vendedor' WHERE id=:c; SELECT pg_temp.fecha();
UPDATE colaboradores SET cargo='Estoquista' WHERE id=:c; SELECT pg_temp.fecha();
UPDATE colaboradores SET data_admissao=data_admissao+1 WHERE id=:c; UPDATE colaboradores SET status='pendente' WHERE id=:c; UPDATE colaboradores SET status='ativo' WHERE id=:c; SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.champions(:c,current_date-10)=6, 'corrigir admissao ou passar por pendente nao muda venda passada');
ROLLBACK TO p0;
-- casos da segunda leitura: passado, pendente, admissao, cargo renomeado, script
CREATE FUNCTION pg_temp.bate_desde(_c uuid, _d date) RETURNS boolean LANGUAGE sql AS $$
  SELECT bool_and(pg_temp.champions(_c, d::date) IS NOT DISTINCT FROM (SELECT percentual FROM comissao_resolver('00000000-0000-4000-8000-0000000000a1', _c, d::date)))
    FROM generate_series(_d, current_date + 60, interval '1 day') d $$;
SAVEPOINT p1;
SET LOCAL session_replication_role=replica; DELETE FROM comissao_percentual_historico; SET LOCAL session_replication_role=origin;
INSERT INTO comissao_percentual_historico(empresa_id,papel,percentual_anterior,percentual_novo,alterado_em)
 VALUES (:e,'padrao',NULL,3,now()-interval '10 days'),(:e,'padrao',3,2,now()-interval '3 days'); SELECT pg_temp.fecha();
SELECT salvar_comissao_regra(:e,'colaborador',:c,6,current_date+70,'depois'); SELECT pg_temp.fecha();
SELECT comissao_publicar_percentual(:c, current_date-40); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate_desde(:c,current_date-40) AND pg_temp.champions(:c,current_date-20)=4 AND pg_temp.champions(:c,current_date-5)=3 AND pg_temp.champions(:c,current_date)=2, 'data passada leva as mudancas do padrao, e antes da primeira vale 4');
ROLLBACK TO p1;
UPDATE colaboradores SET status='pendente' WHERE id=:c; SELECT pg_temp.fecha();
SELECT salvar_comissao_regra(:e,'colaborador',:c,8,current_date+35,'x'); SELECT pg_temp.fecha();
UPDATE colaboradores SET status='ativo' WHERE id=:c; SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:c) AND pg_temp.champions(:c,current_date+40)=8, 'pendente completo que volta a ativo recebe o aviso');
INSERT INTO colaboradores(id,empresa_id,nome_completo,cpf,nome_mae,data_admissao,cargo,departamento,salario_base,tipo_contrato)
 VALUES ('00000000-0000-4000-8000-0000000000d7',:e,'Admitido Antes','52998224725','M',current_date-25,'Outro','X',1,'clt'),
        ('00000000-0000-4000-8000-0000000000d8',:e,'Admitido Depois','11144477735','M',current_date+40,'Outro','X',1,'clt'); SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate_desde('00000000-0000-4000-8000-0000000000d7',current_date-25), 'cadastro feito depois da admissao cobre desde a admissao');
SELECT pg_temp.espera(pg_temp.champions('00000000-0000-4000-8000-0000000000d8',current_date+39) IS NULL AND pg_temp.champions('00000000-0000-4000-8000-0000000000d8',current_date+40) IS NOT NULL, 'admissao futura comeca no dia certo');
UPDATE colaboradores SET data_admissao=current_date-5 WHERE id='00000000-0000-4000-8000-0000000000d8'; SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate_desde('00000000-0000-4000-8000-0000000000d8',current_date-5), 'admissao antecipada, mesmo para o passado');
UPDATE colaboradores SET cargo='Vendedor', cargo_id=NULL WHERE id=:o; SELECT pg_temp.fecha();
UPDATE cargos SET nome='Vendedor Externo' WHERE id='00000000-0000-4000-8000-0000000000ca'; SELECT pg_temp.fecha();
SELECT pg_temp.espera(pg_temp.bate(:o), 'cargo renomeado');
SELECT comissao_publicar_todos(:e,current_date);
SELECT salvar_comissao_regra(:e,'colaborador',:o,7.5,current_date,'mesma transacao'); SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
SELECT pg_temp.espera(pg_temp.bate(:o) AND pg_temp.champions(:o,current_date)=7.5, 'publicar todos e mudar na mesma transacao');
RESET ROLE;
