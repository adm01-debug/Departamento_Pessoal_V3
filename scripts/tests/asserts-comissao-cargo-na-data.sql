-- Provas da comissao pelo cargo na data da venda, de quem ajusta e do limite de data. BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
\set e '''00000000-0000-4000-8000-0000000000a1'''
\set c '''00000000-0000-4000-8000-0000000000c4'''
\set o '''00000000-0000-4000-8000-0000000000c9'''
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.erro(cmd text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN EXECUTE cmd; RETURN 'nao recusou'; EXCEPTION WHEN OTHERS THEN RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.quem(_u int) RETURNS void LANGUAGE sql AS $$
  SELECT set_config('request.jwt.claims', format('{"sub":"00000000-0000-4000-8000-00000000000%s","role":"authenticated"}', _u), true) $$;
CREATE FUNCTION pg_temp.pct(_c uuid, _d date) RETURNS numeric LANGUAGE sql AS
  $$ SELECT percentual FROM comissao_resolver('00000000-0000-4000-8000-0000000000a1', _c, _d) $$;
INSERT INTO cargos(id,empresa_id,nome,salario_base) VALUES
 ('00000000-0000-4000-8000-0000000000e1',:e,'Vendedor',1),('00000000-0000-4000-8000-0000000000e2',:e,'Closer',1),('00000000-0000-4000-8000-0000000000e3',:e,'SDR',1);
INSERT INTO parametros_sistema(empresa_id,nome,valor,tipo_dado) SELECT :e,n,'4','number' FROM unnest(ARRAY['comissao.percentual_padrao','comissao.percentual.closer','comissao.percentual.sdr']) n;
INSERT INTO evento_destinos(nome,url,tipos,segredo_env,ativo) VALUES ('champions.teste','http://127.0.0.1:1/c',ARRAY['comissao.percentual.definido'],'PROMO_EVENTOS_TESTE',true);

SELECT 'papel: RH'; SELECT pg_temp.quem(2); SET LOCAL ROLE authenticated;
SELECT pg_temp.espera(comissao_pode_ver(:e) AND NOT comissao_pode_ajustar(:e), 'RH ve e nao ajusta');
SELECT pg_temp.espera((SELECT count(*)=3 FROM comissao_por_colaborador(:e)) AND (SELECT count(*)=0 FROM comissao_regras_listar(:e)) AND (SELECT count(*)=1 FROM comissao_percentual_vigente(:e,'closer')), 'RH le percentuais e regras');
SELECT pg_temp.espera(pg_temp.erro(format('SELECT %s', f)) LIKE '%ermissao%' OR pg_temp.erro(format('SELECT %s', f)) LIKE '%Diretora%', 'RH nao grava: '||f)
  FROM unnest(ARRAY['salvar_comissao_regra(''00000000-0000-4000-8000-0000000000a1'',''cargo'',''00000000-0000-4000-8000-0000000000e1'',5,current_date)',
                    'salvar_comissao_percentual(''00000000-0000-4000-8000-0000000000a1'',''padrao'',9)']) f;
RESET ROLE;
SELECT 'papel: gestor e usuario comum';
SELECT pg_temp.quem(n) FROM unnest(ARRAY[3]) n; SET LOCAL ROLE authenticated;
SELECT pg_temp.espera(NOT comissao_pode_ver(:e) AND pg_temp.erro('SELECT * FROM comissao_por_colaborador(''00000000-0000-4000-8000-0000000000a1'')') LIKE '%sem permissao%', 'gestor nao ve comissao');
RESET ROLE; SELECT pg_temp.quem(4); SET LOCAL ROLE authenticated;
SELECT pg_temp.espera(NOT comissao_pode_ver(:e) AND (SELECT count(*)=1 FROM comissao_percentual_efetivo(:e,:c)) AND (SELECT count(*)=0 FROM comissao_regras), 'comum ve so o proprio percentual');
SELECT pg_temp.espera((SELECT count(*)=1 FROM colaborador_cargos_historico), 'comum ve so o proprio historico de cargo');
RESET ROLE;
SELECT 'papel: autorizada pelo administrador';
SELECT pg_temp.quem(1); SET LOCAL ROLE authenticated;
SELECT pg_temp.espera((SELECT autorizado FROM autorizar_comissao_percentual(:e,'gestor@teste.invalid')), 'administrador autoriza pelo e-mail');
RESET ROLE; SELECT pg_temp.quem(3); SET LOCAL ROLE authenticated;
SELECT pg_temp.espera(comissao_pode_ajustar(:e), 'autorizada ajusta');
SELECT pg_temp.espera(pg_temp.erro(format('SELECT salvar_comissao_regra(%L,''cargo'',''00000000-0000-4000-8000-0000000000e1'',5,%L)', :e, date_trunc('month',current_date)::date-1)) LIKE '%primeiro dia deste mes%', 'regra nao comeca no mes passado');
SELECT salvar_comissao_regra(:e,'cargo','00000000-0000-4000-8000-0000000000e1',5,date_trunc('month',current_date)::date,'vendedor') IS NOT NULL;
SELECT salvar_comissao_regra(:e,'cargo','00000000-0000-4000-8000-0000000000e2',8,date_trunc('month',current_date)::date,'closer') IS NOT NULL;
SELECT pg_temp.espera((SELECT percentual=8 AND origem='cargo' FROM comissao_percentual_vigente(:e,'closer')) AND (SELECT percentual=4 AND origem='padrao_empresa' FROM comissao_percentual_vigente(:e,'sdr')), 'percentual vigente ve a regra do cargo; sem regra, o padrao');
SELECT pg_temp.espera(pg_temp.erro('SELECT * FROM salvar_comissao_percentual(''00000000-0000-4000-8000-0000000000a1'',''closer'',9)') LIKE '%regra com vigencia%', 'campo proprio de Closer nao existe mais');
RESET ROLE;
SELECT pg_temp.espera((SELECT count(*)=2 FROM parametros_sistema WHERE nome LIKE 'comissao.percentual.%' AND empresa_id=:e), 'valor antigo de Closer e SDR fica guardado');

SELECT 'troca de cargo no meio do mes';
SELECT pg_temp.espera(pg_temp.pct(:c, current_date)=5, 'antes da troca vale a regra do cargo Vendedor');
SELECT pg_temp.quem(2);
SAVEPOINT hoje;
UPDATE colaboradores SET cargo='Closer' WHERE id=:c;
SELECT pg_temp.espera((SELECT cargo_id='00000000-0000-4000-8000-0000000000e2' FROM colaboradores WHERE id=:c), 'trocar o nome do cargo religa a pessoa ao cargo certo');
SELECT pg_temp.espera(pg_temp.pct(:c, current_date-1)=CASE WHEN current_date-1 < date_trunc('month',current_date) THEN 4 ELSE 5 END AND pg_temp.pct(:c, current_date)=8, 'venda de ontem fica no cargo antigo; a de hoje, no novo');
ROLLBACK TO hoje;
-- promocao registrada com data no meio do mes: a tela grava a promocao e depois o cadastro
SELECT date_trunc('month',current_date)::date + LEAST(9, extract(day from current_date)::int - 1) AS meio \gset
INSERT INTO promocoes(id,colaborador_id,cargo_novo_id,data_vigencia,created_at) VALUES ('00000000-0000-4000-8000-0000000000d1',:c,'00000000-0000-4000-8000-0000000000e2',:'meio',clock_timestamp());
UPDATE colaboradores SET cargo_id='00000000-0000-4000-8000-0000000000e2', cargo='Closer' WHERE id=:c;
SELECT pg_temp.espera(bool_and(pg_temp.pct(:c, d::date) = CASE WHEN d::date >= :'meio'::date THEN 8 ELSE 5 END), 'cada dia do mes usa o cargo daquele dia')
  FROM generate_series(date_trunc('month',current_date), current_date, interval '1 day') d;
SELECT pg_temp.espera((SELECT count(*)=2 AND max(desde)=:'meio'::date FROM colaborador_cargos_historico WHERE colaborador_id=:c), 'historico guarda o cargo antigo e o novo com a data');
SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
SELECT pg_temp.espera((SELECT bool_or(dados->>'vigencia_inicio'=:'meio' AND (dados->>'percentual')::numeric=8) FROM outbox WHERE tipo='comissao.percentual.definido'), 'o aviso ao Champions sai com a data da troca');
SELECT pg_temp.espera(pg_temp.erro(c) LIKE 'historico de cargo nao muda%','historico: '||c) FROM unnest(ARRAY['DELETE FROM colaborador_cargos_historico','UPDATE colaborador_cargos_historico SET desde=current_date','TRUNCATE colaborador_cargos_historico']) c;

SELECT 'historico de cargo: casos da conferencia';
-- Regras de cargo desde sempre, para a conta nao depender do dia do mes. Vendedor 5, Closer 8, SDR 3.
SAVEPOINT casos;
SET LOCAL session_replication_role=replica;  -- a regra e imutavel; aqui so para a data nao depender do dia do teste
UPDATE comissao_regras SET vigencia_inicio='2020-01-01' WHERE cargo_id IS NOT NULL;
INSERT INTO comissao_regras(empresa_id,escopo,cargo_id,percentual,vigencia_inicio,criado_por) VALUES (:e,'cargo','00000000-0000-4000-8000-0000000000e3',3,'2020-01-01','00000000-0000-4000-8000-000000000001');
SET LOCAL session_replication_role=origin;
SELECT pg_temp.quem(2);
-- 1. admissao futura e troca antes de comecar
INSERT INTO colaboradores(id,empresa_id,nome_completo,cpf,nome_mae,data_admissao,cargo,departamento,salario_base,status) VALUES ('00000000-0000-4000-8000-0000000000ca',:e,'Futura','55555555555','Mae',current_date+20,'SDR','x',1,'ativo');
UPDATE colaboradores SET cargo='Closer' WHERE id='00000000-0000-4000-8000-0000000000ca';
SELECT pg_temp.espera(pg_temp.pct('00000000-0000-4000-8000-0000000000ca',current_date+20)=8 AND pg_temp.pct('00000000-0000-4000-8000-0000000000ca',current_date+60)=8, 'admissao futura: troca antes de comecar vale desde a admissao');
-- 2. promocao antiga para o mesmo cargo, ja fora do historico
INSERT INTO promocoes(colaborador_id,cargo_novo_id,data_vigencia,created_at) VALUES (:o,'00000000-0000-4000-8000-0000000000e2','2023-03-01','2023-03-01');
UPDATE colaboradores SET cargo='Closer' WHERE id=:o;
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-20)=5 AND pg_temp.pct(:o,current_date)=8, 'promocao antiga nao puxa a troca de hoje para tras');
-- 3. promocao com data anterior a uma troca ja registrada
UPDATE colaboradores SET cargo='SDR' WHERE id=:o;
INSERT INTO promocoes(id,colaborador_id,cargo_novo_id,data_vigencia,created_at) VALUES ('00000000-0000-4000-8000-0000000000d2',:o,'00000000-0000-4000-8000-0000000000e2',(current_date-10)::text,clock_timestamp());
UPDATE colaboradores SET cargo='Closer' WHERE id=:o;
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-11)=5 AND pg_temp.pct(:o,current_date-10)=8 AND pg_temp.pct(:o,current_date)=8 AND pg_temp.pct(:o,current_date+30)=8, 'promocao com data anterior vale dela em diante, hoje inclusive');
-- 4. correcao da data de uma promocao ja aplicada: para depois e para antes
UPDATE promocoes SET data_vigencia=(current_date-4)::text WHERE id='00000000-0000-4000-8000-0000000000d2';
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-5)<>8 AND pg_temp.pct(:o,current_date-4)=8 AND pg_temp.pct(:o,current_date)=8, 'data corrigida para depois: os dias antes voltam ao cargo anterior');
UPDATE promocoes SET data_vigencia=(current_date-15)::text WHERE id='00000000-0000-4000-8000-0000000000d2';
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-16)=5 AND pg_temp.pct(:o,current_date-15)=8 AND pg_temp.pct(:o,current_date)=8, 'data corrigida para antes: vale da nova data');
SELECT count(*) AS linhas FROM colaborador_cargos_historico WHERE colaborador_id=:o \gset
UPDATE promocoes SET motivo='so o motivo', data_vigencia=data_vigencia WHERE id='00000000-0000-4000-8000-0000000000d2';
SELECT pg_temp.espera((SELECT count(*)=:linhas FROM colaborador_cargos_historico WHERE colaborador_id=:o), 'editar sem mudar cargo nem data nao cria linha');
-- 5. correcao do cargo (a tela edita a promocao e depois o cadastro) e edicao desfeita pela tela
UPDATE promocoes SET cargo_novo_id='00000000-0000-4000-8000-0000000000e3' WHERE id='00000000-0000-4000-8000-0000000000d2';
SAVEPOINT desfaz;
UPDATE promocoes SET cargo_novo_id='00000000-0000-4000-8000-0000000000e2' WHERE id='00000000-0000-4000-8000-0000000000d2';
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-16)=5 AND pg_temp.pct(:o,current_date-15)=8 AND pg_temp.pct(:o,current_date)=8, 'edicao desfeita pela tela volta ao que era');
ROLLBACK TO desfaz;
UPDATE colaboradores SET cargo_id='00000000-0000-4000-8000-0000000000e3', cargo='SDR' WHERE id=:o;
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-16)=5 AND pg_temp.pct(:o,current_date-15)=3 AND pg_temp.pct(:o,current_date)=3, 'cargo corrigido vale da data da promocao');
-- 6. a mesma promocao nao conta duas vezes; e troca posterior nao e desfeita por correcao
UPDATE colaboradores SET cargo='Vendedor' WHERE id=:o; UPDATE colaboradores SET cargo='SDR' WHERE id=:o;
SELECT pg_temp.espera((SELECT desde=current_date AND promocao_id IS NULL FROM colaborador_cargos_historico WHERE colaborador_id=:o ORDER BY registrado_em DESC LIMIT 1), 'promocao ja usada nao conta de novo');
UPDATE promocoes SET data_vigencia=(current_date-2)::text WHERE id='00000000-0000-4000-8000-0000000000d2';
SELECT pg_temp.espera(pg_temp.pct(:o,current_date-15)=3 AND pg_temp.pct(:o,current_date)=3, 'correcao depois de outra troca nao mexe no historico');
-- 7. data absurda nao passa da admissao
INSERT INTO promocoes(colaborador_id,cargo_novo_id,data_vigencia,created_at) VALUES (:o,'00000000-0000-4000-8000-0000000000e2','0001-01-01',clock_timestamp());
UPDATE colaboradores SET cargo='Closer' WHERE id=:o;
SELECT pg_temp.espera((SELECT desde=(SELECT data_admissao FROM colaboradores WHERE id=:o) FROM colaborador_cargos_historico WHERE colaborador_id=:o ORDER BY registrado_em DESC LIMIT 1), 'ninguem tem cargo antes da admissao');
-- 8. readmissao: com cargo novo vale da nova admissao; com a admissao antiga mantida, vale de hoje
UPDATE colaboradores SET status='desligado', data_desligamento=current_date-40 WHERE id=:c;
SAVEPOINT readmissao;
UPDATE colaboradores SET status='ativo', data_desligamento=NULL, data_admissao=current_date-5, cargo='SDR' WHERE id=:c;
SELECT pg_temp.espera(pg_temp.pct(:c,current_date-5)=3 AND pg_temp.pct(:c,current_date)=3 AND pg_temp.pct(:c,current_date-41)<>3, 'readmitido com cargo novo vale da nova admissao, e a venda antiga nao muda');
ROLLBACK TO readmissao;
UPDATE colaboradores SET status='ativo', data_desligamento=NULL, cargo='SDR' WHERE id=:c;
SELECT pg_temp.espera(pg_temp.pct(:c,current_date-41)<>3 AND pg_temp.pct(:c,current_date)=3, 'reativado sem admissao nova: o cargo novo vale de hoje');
-- cadastro e calculo dizem o mesmo cargo hoje, para todos que ja comecaram
SELECT pg_temp.espera((SELECT bool_and(k.percentual IS NOT DISTINCT FROM r.percentual) FROM colaboradores c CROSS JOIN LATERAL comissao_resolver(c.empresa_id,c.id,current_date) r LEFT JOIN comissao_regras k ON k.cargo_id=c.cargo_id AND k.arquivado_em IS NULL WHERE c.empresa_id=:e AND c.data_admissao<=current_date AND k.id IS NOT NULL), 'hoje, cadastro e calculo usam o mesmo cargo');
SELECT count(*) AS avisos FROM outbox WHERE tipo='comissao.percentual.definido' \gset
SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
SELECT pg_temp.espera((SELECT count(*)>:avisos FROM outbox WHERE tipo='comissao.percentual.definido'), 'correcoes tambem avisam o Champions');
ROLLBACK TO casos;

SELECT 'quem criou, encerrou e cancelou';
SELECT pg_temp.quem(3); SET LOCAL ROLE authenticated;
SELECT salvar_comissao_regra(:e,'colaborador',:o,6,current_date,'a') IS NOT NULL;
SELECT salvar_comissao_regra(:e,'colaborador',:o,7,current_date+5,'b') IS NOT NULL;
SELECT arquivar_comissao_regra((SELECT id FROM comissao_regras WHERE colaborador_id=:o AND percentual=7));
SELECT encerrar_comissao_regra((SELECT id FROM comissao_regras WHERE colaborador_id=:o AND percentual=6), current_date);
RESET ROLE;
SELECT pg_temp.espera((SELECT bool_and(criado_por='00000000-0000-4000-8000-000000000003') FROM comissao_regras)
  AND (SELECT arquivado_por='00000000-0000-4000-8000-000000000003' AND encerrado_por IS NULL FROM comissao_regras WHERE percentual=7)
  AND (SELECT encerrado_por='00000000-0000-4000-8000-000000000003' AND arquivado_por IS NULL FROM comissao_regras WHERE colaborador_id=:o AND percentual=6), 'cada acao guarda o id de quem fez');
SELECT pg_temp.quem(1); SET LOCAL ROLE authenticated;
SELECT count(*) FROM autorizar_comissao_percentual(:e,'gestor@teste.invalid',false);
RESET ROLE; SELECT pg_temp.quem(3); SET LOCAL ROLE authenticated;
SELECT pg_temp.espera(NOT comissao_pode_ajustar(:e) AND NOT comissao_pode_ver(:e), 'revogada deixa de ajustar e de ver');
