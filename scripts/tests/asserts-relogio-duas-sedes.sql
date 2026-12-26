-- Provas da 20261227093000 sobre a estrutura real, com dados ficticios. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.dia(_c uuid, _d date) RETURNS text LANGUAGE sql AS
  $$ SELECT string_agg(ordem || left(tipo,1) || to_char(hora,'HH24:MI'), ' ' ORDER BY ordem) FROM batidas_ponto WHERE colaborador_id=_c AND data=_d $$;
CREATE FUNCTION pg_temp.marca(VARIADIC p text[]) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT jsonb_agg(jsonb_build_object('pos', split_part(x,'=',1), 'hora', split_part(x,'=',2)||':00', 'data', NULL)) FROM unnest(p) x $$;
SET LOCAL request.jwt.claims='{"role":"service_role"}';
INSERT INTO ponto_rep_dispositivos(id,empresa_id,nome,unidade,token_hash,token_prefixo) VALUES
 ('00000000-0000-4000-8000-0000000000f1','00000000-0000-4000-8000-0000000000a1','RV','RV',repeat('a',64),'a'),
 ('00000000-0000-4000-8000-0000000000f2','00000000-0000-4000-8000-0000000000a1','SP','SP',repeat('b',64),'b');
-- a mesma pessoa com codigo 5 em RV e 9 em SP; em SP o codigo 5 e de outra pessoa
INSERT INTO ponto_rep_funcionarios(empresa_id,dispositivo_id,codigo,colaborador_id,vinculo_metodo) VALUES
 ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f1',5,'00000000-0000-4000-8000-0000000000c4','cpf'),
 ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f2',9,'00000000-0000-4000-8000-0000000000c4','cpf'),
 ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f2',5,'00000000-0000-4000-8000-0000000000c9','cpf');
SELECT 'ok: uma pessoa com um codigo em cada sede';
DO $$ BEGIN
  INSERT INTO ponto_rep_funcionarios(empresa_id,dispositivo_id,codigo,colaborador_id,vinculo_metodo)
  VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f1',6,'00000000-0000-4000-8000-0000000000c4','cpf');
  RAISE EXCEPTION 'FALHOU: dois codigos na mesma sede';
EXCEPTION WHEN unique_violation THEN NULL; END $$;
SELECT 'ok: dois codigos na mesma sede continuam recusados';
CREATE FUNCTION pg_temp.grava(_disp int, _cod int, _d date, _m jsonb) RETURNS void LANGUAGE sql AS $$
  INSERT INTO ponto_rep_dias(empresa_id,dispositivo_id,funcionario_codigo,data,marcacoes,hash_conteudo)
  VALUES ('00000000-0000-4000-8000-0000000000a1',('00000000-0000-4000-8000-0000000000f'||_disp)::uuid,_cod,_d,COALESCE(_m,'[]'),md5(_m::text)||md5(_m::text))
  ON CONFLICT (dispositivo_id,funcionario_codigo,data) DO UPDATE SET marcacoes=excluded.marcacoes, processado_em=NULL $$;
CREATE FUNCTION pg_temp.processa() RETURNS text LANGUAGE sql AS $$ SELECT p::text FROM ponto_rep_processar_dias('00000000-0000-4000-8000-0000000000a1', 500) p $$;
\set c '\'00000000-0000-4000-8000-0000000000c4\''

-- um relogio so: como sempre foi, com a posicao do cartao
SELECT pg_temp.grava(1,5,'2026-12-01',pg_temp.marca('E1=08:00','S1=12:00','E2=13:00','S2=18:00'));
SELECT pg_temp.grava(1,5,'2026-12-02',pg_temp.marca('E2=13:00','S2=18:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-01')='1e08:00 2s12:00 3e13:00 4s18:00' AND pg_temp.dia(:c,'2026-12-02')='3e13:00 4s18:00', 'dia de uma sede nao mudou');
-- manha em RV, tarde em SP
SELECT pg_temp.grava(1,5,'2026-12-03',pg_temp.marca('E1=08:00','S1=12:00'));
SELECT pg_temp.processa();
SELECT pg_temp.grava(2,9,'2026-12-03',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-03')='1e08:00 2s12:00 3e14:00 4s18:00', 'manha em RV e tarde em SP somam no mesmo dia');
SELECT pg_temp.espera((SELECT entrada_1='08:00' AND saida_1='12:00' AND entrada_2='14:00' AND saida_2='18:00' AND total_batidas=4 FROM registros_ponto WHERE colaborador_id=:c AND data='2026-12-03'), 'resumo do dia com as quatro');
-- a sede que chega depois tem o horario mais cedo
SELECT pg_temp.grava(1,5,'2026-12-04',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.processa();
CREATE TEMP TABLE ids AS SELECT id, hora FROM batidas_ponto WHERE colaborador_id=:c AND data='2026-12-04';
SELECT pg_temp.grava(2,9,'2026-12-04',pg_temp.marca('E1=07:00','S1=11:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-04')='1e07:00 2s11:00 3e14:00 4s18:00', 'sede que chega depois entra antes');
SELECT pg_temp.espera((SELECT count(*)=2 FROM ids JOIN batidas_ponto b USING (id, hora)), 'batida ja gravada mantem id e horario');
-- correcao no relogio de RV depois de juntar
SELECT pg_temp.grava(1,5,'2026-12-04',pg_temp.marca('E1=14:10','S1=18:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-04')='1e07:00 2s11:00 3e14:10 4s18:00', 'correcao no relogio corrige sem duplicar');
SELECT pg_temp.espera((SELECT count(*)=1 FROM ponto_auditoria WHERE justificativa LIKE '%duas sedes%'), 'correcao fica na auditoria');
-- correcao que troca a ordem entre as sedes
SELECT pg_temp.grava(1,5,'2026-12-04',pg_temp.marca('E1=05:00','S1=06:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-04')='1e05:00 2s06:00 3e07:00 4s11:00', 'correcao que muda a ordem renumera o dia');
SELECT pg_temp.espera((SELECT entrada_1='05:00' AND saida_2='11:00' AND total_batidas=4 FROM registros_ponto WHERE colaborador_id=:c AND data='2026-12-04'), 'resumo acompanha');
-- repetir nao muda
CREATE TEMP TABLE foto AS SELECT id, ordem, hora, updated_at FROM batidas_ponto WHERE colaborador_id=:c;
UPDATE ponto_rep_dias SET processado_em=NULL;
SELECT 'reprocessamento: '||pg_temp.processa();
SELECT pg_temp.espera((SELECT count(*) FROM foto JOIN batidas_ponto USING (id,ordem,hora,updated_at))=(SELECT count(*) FROM foto), 'reprocessar nao altera nenhuma batida');
-- esqueceu a saida em RV
SELECT pg_temp.grava(1,5,'2026-12-05',pg_temp.marca('E1=08:00'));
SELECT pg_temp.grava(2,9,'2026-12-05',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-05')='1e08:00 3e14:00 4s18:00', 'saida esquecida deixa a posicao vazia');
-- batida de outra origem no dia: nao mexe e avisa
INSERT INTO batidas_ponto(colaborador_id,empresa_id,data,hora,ordem,tipo,origem) VALUES (:c,'00000000-0000-4000-8000-0000000000a1','2026-12-06','08:00',1,'entrada','manual');
SELECT pg_temp.grava(1,5,'2026-12-06',pg_temp.marca('E1=08:05'));
SELECT pg_temp.grava(2,9,'2026-12-06',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-06')='1e08:00' AND (SELECT count(*)=2 FROM ponto_rep_dias WHERE data='2026-12-06' AND erro_processamento LIKE '%duas sedes%'), 'ajuste manual e preservado e o dia vai para conferencia');
-- mesmo codigo, outra pessoa
SELECT pg_temp.grava(2,5,'2026-12-03',pg_temp.marca('E1=09:00','S1=10:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia('00000000-0000-4000-8000-0000000000c9','2026-12-03')='1e09:00 2s10:00' AND pg_temp.dia(:c,'2026-12-03')='1e08:00 2s12:00 3e14:00 4s18:00', 'mesmo codigo em outra sede e outra pessoa');
-- virada da meia-noite em SP com entrada em RV no dia seguinte
SELECT pg_temp.grava(2,9,'2026-12-08','[{"pos":"E1","hora":"22:00:00","data":null},{"pos":"S1","hora":"05:00:00","data":"2026-12-09"}]');
SELECT pg_temp.grava(1,5,'2026-12-09',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-08')='1e22:00' AND pg_temp.dia(:c,'2026-12-09')='2s05:00 3e14:00 4s18:00', 'turno que vira a noite junta na data certa');
-- a outra sede apaga as marcacoes e depois RV e corrigido: nada se perde, nada se duplica, a fila anda
SELECT pg_temp.grava(1,5,'2026-12-10',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.grava(2,9,'2026-12-10',pg_temp.marca('E1=07:00','S1=11:00'));
SELECT pg_temp.processa();
SELECT pg_temp.grava(2,9,'2026-12-10','[]');
SELECT pg_temp.processa();
SELECT pg_temp.espera((SELECT erro_processamento LIKE '%batida sem marcacao no relogio em 2026-12-10%' FROM ponto_rep_dias WHERE data='2026-12-10' AND funcionario_codigo=9), 'marcacao apagada no relogio vira aviso, a batida fica');
SELECT pg_temp.grava(1,5,'2026-12-10',pg_temp.marca('E1=14:10','S1=18:10'));
SELECT pg_temp.grava(2,5,'2026-12-10',pg_temp.marca('E1=09:00','S1=10:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-10')='1e07:00 2s11:00 3e14:10 4s18:10', 'corrigir RV depois disso nao escreve sobre a batida de SP');
SELECT pg_temp.espera(pg_temp.dia('00000000-0000-4000-8000-0000000000c9','2026-12-10')='1e09:00 2s10:00', 'o dia das outras pessoas segue');
-- troca de vinculo em SP e correcao em RV
SELECT pg_temp.grava(1,5,'2026-12-11',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.grava(2,9,'2026-12-11',pg_temp.marca('E1=07:00','S1=11:00'));
SELECT pg_temp.processa();
UPDATE ponto_rep_funcionarios SET colaborador_id=NULL, vinculo_metodo=NULL WHERE codigo=9;
SELECT pg_temp.grava(1,5,'2026-12-11',pg_temp.marca('E1=14:00','S1=18:05'));
SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.dia(:c,'2026-12-11')='1e07:00 2s11:00 3e14:00 4s18:05' AND (SELECT erro_processamento LIKE '%batida sem marcacao%' FROM ponto_rep_dias WHERE data='2026-12-11' AND funcionario_codigo=5), 'vinculo trocado: corrige e avisa o RH');
UPDATE ponto_rep_funcionarios SET colaborador_id='00000000-0000-4000-8000-0000000000c4', vinculo_metodo='cpf' WHERE codigo=9;
-- o RH passa o codigo de SP para outra pessoa: quem perdeu o codigo e revisto e avisado sem reenvio
SELECT pg_temp.grava(1,5,'2026-12-14',pg_temp.marca('E1=14:00','S1=18:00'));
SELECT pg_temp.grava(2,9,'2026-12-14',pg_temp.marca('E1=07:00','S1=11:00'));
SELECT pg_temp.processa();
SET LOCAL request.jwt.claims='{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}';
SELECT vincular_funcionario_relogio((SELECT id FROM ponto_rep_funcionarios WHERE codigo=9), '00000000-0000-4000-8000-0000000000c3');
SET LOCAL request.jwt.claims='{"role":"service_role"}';
SELECT pg_temp.processa();
SELECT pg_temp.espera((SELECT erro_processamento LIKE '%batida sem marcacao no relogio em 2026-12-14%' FROM ponto_rep_dias WHERE data='2026-12-14' AND funcionario_codigo=5) AND pg_temp.dia('00000000-0000-4000-8000-0000000000c3','2026-12-14')='1e07:00 2s11:00', 'trocar o vinculo avisa o RH na hora');
-- um dia que o banco recusa nao desfaz os outros
SELECT pg_temp.grava(1,5,'2026-12-12',pg_temp.marca('E1=08:00','S1=12:00','E2=13:00','S2=17:00'));
SELECT pg_temp.processa();
SELECT pg_temp.grava(1,5,'2026-12-12',pg_temp.marca('E1=13:00','S1=17:00'));
SELECT pg_temp.grava(2,5,'2026-12-13',pg_temp.marca('E1=09:00','S1=10:00'));
SELECT pg_temp.processa();
SELECT pg_temp.espera((SELECT processado_em IS NULL AND erro_processamento LIKE 'nao convertido%' FROM ponto_rep_dias WHERE data='2026-12-12') AND pg_temp.dia('00000000-0000-4000-8000-0000000000c9','2026-12-13')='1e09:00 2s10:00', 'dia recusado fica pendente com motivo e os outros entram');
SELECT pg_temp.espera((SELECT count(*)=0 FROM logs_sistema WHERE mensagem LIKE 'Falha ao consolidar%'), 'nenhuma falha ao resumir o dia');
