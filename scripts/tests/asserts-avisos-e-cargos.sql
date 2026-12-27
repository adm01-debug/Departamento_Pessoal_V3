-- Provas dos avisos de exame e de backup, do bloqueio de IP e dos cargos. BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
\set e '''00000000-0000-4000-8000-0000000000a1'''
\set c '''00000000-0000-4000-8000-0000000000c4'''
\set o '''00000000-0000-4000-8000-0000000000c9'''
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.erro(cmd text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE cmd; RETURN 'nao recusou'; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.exame(_id int, _c uuid, _validade date, _status text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO asos(id,empresa_id,colaborador_id,tipo,data_exame,data_validade,resultado,status)
  VALUES (('00000000-0000-4000-8000-0000000001'||lpad(_id::text,2,'0'))::uuid,'00000000-0000-4000-8000-0000000000a1',_c,'periodico',_validade-365,_validade,'apto',_status) $$;
CREATE FUNCTION pg_temp.avisos(_id int) RETURNS bigint LANGUAGE sql AS $$
  SELECT count(*) FROM notificacoes WHERE tipo='aso_vencendo' AND entidade_id=('00000000-0000-4000-8000-0000000001'||lpad(_id::text,2,'0'))::uuid $$;
SELECT 'exame';
SELECT pg_temp.exame(1,:c,current_date+5,'validado'), pg_temp.exame(2,:o,current_date-30,'validado'), pg_temp.exame(3,:o,current_date+200,'recebido_rh'),
       pg_temp.exame(4,'00000000-0000-4000-8000-0000000000c3',current_date-3,'cancelado'), pg_temp.exame(5,'00000000-0000-4000-8000-0000000000c3',current_date-3,'arquivado');
SELECT pg_temp.espera(notificar_asos_vencendo()=4, 'avisa administrador e RH uma vez por exame');
SELECT pg_temp.espera(pg_temp.avisos(1)=2 AND pg_temp.avisos(2)=0 AND pg_temp.avisos(4)=0 AND pg_temp.avisos(5)=2, 'nao avisa renovado nem cancelado; arquivado e exame valido e avisa');
SELECT pg_temp.espera(notificar_asos_vencendo()=0, 'no dia seguinte nao repete');
UPDATE asos SET data_exame=data_exame-10, data_validade=current_date-1 WHERE id='00000000-0000-4000-8000-000000000101';
SELECT pg_temp.espera(notificar_asos_vencendo()=2 AND notificar_asos_vencendo()=0 AND pg_temp.avisos(1)=4, 'vencido e outro prazo: mais um aviso, e so um');
UPDATE asos SET status='cancelado' WHERE id='00000000-0000-4000-8000-000000000103';
SELECT pg_temp.espera(notificar_asos_vencendo()=2 AND pg_temp.avisos(2)=2, 'renovacao cancelada: o antigo volta a avisar');
-- aviso ja dado pela versao diaria (dia do aviso em data_referencia)
SELECT pg_temp.exame(6,'00000000-0000-4000-8000-0000000000c3',current_date-40,'validado');
INSERT INTO notificacoes(user_id,empresa_id,tipo,titulo,mensagem,entidade_tipo,entidade_id,data_referencia) SELECT u,:e,'aso_vencendo','🚨 ASO vencido (NR-07)','x','aso','00000000-0000-4000-8000-000000000106',current_date FROM unnest(ARRAY['00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002']::uuid[]) u;
SELECT pg_temp.espera(notificar_asos_vencendo()=0, 'aviso da versao anterior nao se repete');
SELECT pg_temp.espera(pg_temp.erro('INSERT INTO notificacoes(user_id,empresa_id,tipo,titulo,mensagem,entidade_id,data_referencia) SELECT user_id,empresa_id,tipo,titulo,mensagem,entidade_id,data_referencia FROM notificacoes WHERE tipo=''aso_vencendo'' LIMIT 1') LIKE '%uq_notif_aso_prazo%', 'o banco impede o aviso repetido');

SELECT 'backup';
SELECT pg_temp.espera((SELECT count(*)=2 AND bool_and(last_backup_at IS NULL AND hours_since IS NULL) FROM alert_stale_backup()), 'nunca rodou: avisa todas as empresas ativas');
INSERT INTO backup_logs(empresa_id,acao,status,started_at) VALUES (:e,'run','success',now()-interval '40 days'),(:e,'run','success',now()-interval '2 hours'),(:e,'run','error',now()-interval '1 hour'),('00000000-0000-4000-8000-0000000000b1','run','skipped',now()),('00000000-0000-4000-8000-0000000000b1','run','success',now()-interval '30 hours');
SELECT pg_temp.espera((SELECT array_agg(empresa_id)=ARRAY['00000000-0000-4000-8000-0000000000b1']::uuid[] AND bool_and(hours_since=30) FROM alert_stale_backup()), 'copia boa de hoje cala o alerta mesmo com uma antiga; pulada nao conta como copia');
SELECT pg_temp.espera(notificar_backup_parado()=1 AND notificar_backup_parado()=0, 'um aviso por semana');

SELECT 'bloqueio de IP'; SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}'; SET LOCAL ROLE authenticated;
INSERT INTO blocked_ips(ip_address,reason,permanent,expires_at) VALUES ('203.0.113.7','antigo',false,now()-interval '1 day');
INSERT INTO blocked_ips(ip_address,reason,permanent,expires_at) VALUES ('203.0.113.7','de novo',true,NULL) ON CONFLICT (ip_address) DO UPDATE SET reason=EXCLUDED.reason, permanent=EXCLUDED.permanent, expires_at=EXCLUDED.expires_at;
RESET ROLE;
SELECT pg_temp.espera((SELECT count(*)=1 AND bool_and(permanent AND reason='de novo') FROM blocked_ips) AND is_ip_blocked('203.0.113.7'), 'bloquear de novo vale e nao duplica');
SELECT pg_temp.espera((SELECT count(*)=1 FROM audit_log WHERE tabela='blocked_ips' AND acao='UPDATE' AND dados_anteriores->>'reason'='antigo'), 'o bloqueio anterior fica na trilha');

SELECT 'cargos';
INSERT INTO cargos(id,empresa_id,nome,salario_base) VALUES ('00000000-0000-4000-8000-0000000000f1',:e,'Comprador',1),('00000000-0000-4000-8000-0000000000f2','00000000-0000-4000-8000-0000000000b1','Comprador',1);
SELECT pg_temp.espera(pg_temp.erro('INSERT INTO cargos(empresa_id,nome,salario_base) VALUES (''00000000-0000-4000-8000-0000000000a1'','' comprador '',1)') LIKE '%uq_cargos_empresa_nome_ativo%', 'mesmo nome na mesma empresa e recusado');
UPDATE colaboradores SET cargo='comprador' WHERE id=:c;
SELECT pg_temp.espera((SELECT cargo_id='00000000-0000-4000-8000-0000000000f1' FROM colaboradores WHERE id=:c), 'liga pelo nome, na empresa certa');
UPDATE colaboradores SET cargo='Fora da lista' WHERE id=:c;
SELECT pg_temp.espera((SELECT cargo_id IS NULL AND cargo='Fora da lista' FROM colaboradores WHERE id=:c) AND (SELECT 'cargo'=ANY(falta_completar) FROM vw_colaboradores_situacao_cadastro WHERE colaborador_id=:c), 'cargo fora da lista desliga e aparece como falta');
UPDATE colaboradores SET cargo_id='00000000-0000-4000-8000-0000000000f1' WHERE id=:c;
SELECT pg_temp.espera((SELECT cargo='Comprador' FROM colaboradores WHERE id=:c), 'escolher o cargo acerta o nome');
SELECT pg_temp.espera(pg_temp.erro('UPDATE colaboradores SET cargo_id=''00000000-0000-4000-8000-0000000000f2'' WHERE id=''00000000-0000-4000-8000-0000000000c4''') LIKE '%nao e desta empresa', 'cargo de outra empresa e recusado');
UPDATE colaboradores SET telefone='11999990000' WHERE id=:c;
SELECT pg_temp.espera((SELECT cargo_id='00000000-0000-4000-8000-0000000000f1' FROM colaboradores WHERE id=:c), 'mudar outro dado nao mexe no cargo');
