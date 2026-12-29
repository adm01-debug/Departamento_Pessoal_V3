-- Provas da 20261228110000: relogio e lancamento do RH no mesmo dia, com dados ficticios. Roda em BEGIN..ROLLBACK.
\set ON_ERROR_STOP 1
CREATE FUNCTION pg_temp.espera(ok boolean, msg text) RETURNS text LANGUAGE plpgsql AS
  $$ BEGIN IF ok IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', msg; END IF; RETURN 'ok: ' || msg; END $$;
CREATE FUNCTION pg_temp.dia(_c uuid, _d date) RETURNS text LANGUAGE sql AS
  $$ SELECT string_agg(ordem || left(tipo,1) || to_char(hora,'HH24:MI'), ' ' ORDER BY ordem) FROM batidas_ponto WHERE colaborador_id=_c AND data=_d $$;
CREATE FUNCTION pg_temp.marca(VARIADIC p text[]) RETURNS jsonb LANGUAGE sql AS
  $$ SELECT jsonb_agg(jsonb_build_object('pos', split_part(x,'=',1), 'hora', split_part(x,'=',2)||':00', 'data', NULL)) FROM unnest(p) x $$;
-- quem lanca pelos outros precisa do login ligado ao proprio cadastro (20261227182000)
SET LOCAL session_replication_role=replica;
INSERT INTO colaboradores(id,empresa_id,user_id,nome_completo,cpf,nome_mae,data_admissao,cargo,departamento,salario_base,status) VALUES
 ('00000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-000000000002','Rita do RH','77777777777','Mae','2020-01-01','Analista','RH',5000,'ativo') ON CONFLICT (id) DO NOTHING;
SET LOCAL session_replication_role=origin;
SET LOCAL request.jwt.claims='{"role":"service_role"}';
INSERT INTO ponto_rep_dispositivos(id,empresa_id,nome,unidade,token_hash,token_prefixo) VALUES
 ('00000000-0000-4000-8000-0000000000f1','00000000-0000-4000-8000-0000000000a1','RV','RV',repeat('a',64),'a'),
 ('00000000-0000-4000-8000-0000000000f2','00000000-0000-4000-8000-0000000000a1','SP','SP',repeat('b',64),'b');
-- a mesma pessoa com codigo 5 em RV e 9 em SP; em SP o codigo 5 e de outra pessoa
INSERT INTO ponto_rep_funcionarios(empresa_id,dispositivo_id,codigo,colaborador_id,vinculo_metodo) VALUES
 ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f1',5,'00000000-0000-4000-8000-0000000000c4','cpf'),
 ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f2',9,'00000000-0000-4000-8000-0000000000c4','cpf'),
 ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000f2',5,'00000000-0000-4000-8000-0000000000c9','cpf');
CREATE FUNCTION pg_temp.grava(_disp int, _cod int, _d date, _m jsonb) RETURNS void LANGUAGE sql AS $$
  INSERT INTO ponto_rep_dias(empresa_id,dispositivo_id,funcionario_codigo,data,marcacoes,hash_conteudo)
  VALUES ('00000000-0000-4000-8000-0000000000a1',('00000000-0000-4000-8000-0000000000f'||_disp)::uuid,_cod,_d,COALESCE(_m,'[]'),md5(_m::text)||md5(_m::text))
  ON CONFLICT (dispositivo_id,funcionario_codigo,data) DO UPDATE SET marcacoes=excluded.marcacoes, processado_em=NULL $$;
CREATE FUNCTION pg_temp.processa() RETURNS text LANGUAGE sql AS $$ SELECT p::text FROM ponto_rep_processar_dias('00000000-0000-4000-8000-0000000000a1', 500) p $$;
\set c '\'00000000-0000-4000-8000-0000000000c4\''

CREATE FUNCTION pg_temp.vale(_d date) RETURNS text LANGUAGE sql AS
  $$ SELECT string_agg(left(tipo,1) || to_char(hora,'HH24:MI') || CASE WHEN origem='relogio' THEN 'r' ELSE 'm' END, ' ' ORDER BY hora) FROM batidas_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c4' AND data=_d AND desconsiderada_em IS NULL $$;
CREATE FUNCTION pg_temp.resumo(_d date) RETURNS text LANGUAGE sql AS
  $$ SELECT concat_ws(' ', total_batidas, to_char(entrada_1,'HH24:MI'), to_char(saida_1,'HH24:MI'), to_char(entrada_2,'HH24:MI'), to_char(saida_2,'HH24:MI')) FROM registros_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c4' AND data=_d $$;
CREATE FUNCTION pg_temp.rh(cmd text) RETURNS text LANGUAGE plpgsql AS $$ DECLARE r text; BEGIN
  PERFORM set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000002","role":"authenticated"}',true); SET LOCAL ROLE authenticated;
  EXECUTE cmd INTO r; RESET ROLE; PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true); RETURN coalesce(r,'feito');
EXCEPTION WHEN OTHERS THEN RESET ROLE; PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true); RETURN 'erro: '||SQLERRM; END $$;
CREATE FUNCTION pg_temp.lanca(_d date, _h text, _t text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.rh(format(
  'SELECT (public.registrar_batida_ponto(''00000000-0000-4000-8000-0000000000c4'',''00000000-0000-4000-8000-0000000000a1'',%L,%L,%L,p_metadata=>''{"motivo_ajuste":"faltou"}'')).id', _d, _h, _t)) $$;
CREATE FUNCTION pg_temp.corrige(_d date, _de text, _para text) RETURNS text LANGUAGE sql AS $$ SELECT pg_temp.rh(format('SELECT (public.corrigir_batida_ponto(%L,''motivo'',%L)).id',
  (SELECT id FROM batidas_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c4' AND data=_d AND hora=_de::time ORDER BY desconsiderada_em NULLS FIRST LIMIT 1), _para)) $$;

-- o relogio confirma o que o RH lancou: vale a do relogio
SELECT pg_temp.grava(1,5,'2026-12-01',pg_temp.marca('E1=08:00','E2=13:00')); SELECT pg_temp.processa();
SELECT pg_temp.lanca('2026-12-01','12:00','saida') !~ 'erro';
SELECT pg_temp.grava(1,5,'2026-12-01',pg_temp.marca('E1=08:00','S1=12:00','E2=13:00','S2=17:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.vale('2026-12-01')='e08:00r s12:00r e13:00r s17:00r' AND pg_temp.resumo('2026-12-01')='4 08:00 12:00 13:00 17:00', 'o horario confirmado passa a valer pelo relogio: '||pg_temp.vale('2026-12-01'));
SELECT pg_temp.espera((SELECT count(*)=1 FROM batidas_ponto m JOIN batidas_ponto r ON r.id::text=m.device_metadata->>'confirmada_pelo_relogio' WHERE m.data='2026-12-01' AND m.origem='ajuste_manual' AND m.desconsiderada_em IS NOT NULL AND r.origem='relogio')
  AND (SELECT count(*)=1 FROM ponto_auditoria WHERE justificativa='O relógio registrou o mesmo horário'), 'o lancamento continua guardado, ligado a batida do relogio e na trilha');
SELECT pg_temp.espera(pg_temp.corrige('2026-12-01','12:00','12:10') ~ 'AtecSoft|já foi corrigida', 'batida do relogio so se corrige no relogio');
SELECT pg_temp.grava(1,5,'2026-12-01',pg_temp.marca('E1=08:00','S1=12:00','E2=13:00','S2=17:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera((SELECT count(*)=5 FROM batidas_ponto WHERE data='2026-12-01' AND colaborador_id='00000000-0000-4000-8000-0000000000c4'), 'importar de novo nao cria nada');

-- o relogio corrige a hora para uma que o RH ja tinha lancado
SELECT pg_temp.grava(1,5,'2026-12-02',pg_temp.marca('E1=08:05','S1=12:00')); SELECT pg_temp.processa();
SELECT pg_temp.lanca('2026-12-02','08:00','entrada') !~ 'erro';
SELECT pg_temp.grava(1,5,'2026-12-02',pg_temp.marca('E1=08:00','S1=12:00','E2=13:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.vale('2026-12-02')='e08:00r s12:00r e13:00r' AND (SELECT erro_processamento IS NULL FROM ponto_rep_dias WHERE data='2026-12-02'), 'corrigir no relogio para hora ja lancada importa o dia inteiro: '||pg_temp.vale('2026-12-02'));

-- duas sedes, com um lancamento no meio
SELECT pg_temp.lanca('2026-12-03','12:30','saida') !~ 'erro';
SELECT pg_temp.grava(1,5,'2026-12-03',pg_temp.marca('E1=08:00')); SELECT pg_temp.grava(2,9,'2026-12-03',pg_temp.marca('E1=14:00','S1=18:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.vale('2026-12-03')='e08:00r s12:30m e14:00r s18:00r' AND pg_temp.resumo('2026-12-03')='4 08:00 12:30 14:00 18:00' AND (SELECT count(*)=0 FROM ponto_rep_dias WHERE data='2026-12-03' AND erro_processamento IS NOT NULL), 'duas sedes com lancamento no dia: entra tudo: '||pg_temp.vale('2026-12-03'));
SELECT pg_temp.grava(1,5,'2026-12-03',pg_temp.marca('E1=08:00','S1=12:30')); SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.vale('2026-12-03')='e08:00r s12:30r e14:00r s18:00r', 'duas sedes: a sede confirma o lancamento');
CREATE TEMP TABLE foto2 AS SELECT id, ordem, hora, desconsiderada_em FROM batidas_ponto WHERE data='2026-12-03'; SELECT pg_temp.grava(2,9,'2026-12-03',pg_temp.marca('E1=14:00','S1=18:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera((SELECT count(*) FROM foto2 JOIN batidas_ponto USING (id,ordem,hora) WHERE foto2.desconsiderada_em IS NOT DISTINCT FROM batidas_ponto.desconsiderada_em)=(SELECT count(*) FROM foto2), 'duas sedes: importar de novo nao mexe em nada');
-- marcacao demais para as 12 posicoes, com lancamento no dia: o RH decide, e nada se perde
SELECT pg_temp.lanca('2026-12-04','07:00','entrada') !~ 'erro';
SELECT pg_temp.grava(1,5,'2026-12-04',pg_temp.marca('E1=08:00','S1=09:00','E2=10:00','S2=11:00')); SELECT pg_temp.grava(2,9,'2026-12-04',pg_temp.marca('E1=12:00','S1=13:00','E2=14:00','S2=15:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera((SELECT count(*)>=1 FROM ponto_rep_dias WHERE data='2026-12-04' AND erro_processamento LIKE '%duas sedes%') AND pg_temp.vale('2026-12-04') ~ 'e07:00m', 'marcacao demais vai para o RH com aviso');

-- horario repetido
SELECT pg_temp.lanca('2026-12-07',h,t) !~ 'erro' FROM (VALUES ('08:00','entrada'),('08:10','entrada'),('08:20','entrada')) x(h,t);
SELECT pg_temp.espera(pg_temp.lanca('2026-12-07','08:00','entrada') ~ 'Já existe entrada às 08:00', 'lancar horario repetido avisa em portugues');
SELECT pg_temp.espera(pg_temp.corrige('2026-12-07','08:00','08:30') !~ 'erro' AND pg_temp.lanca('2026-12-07','08:00','entrada') !~ 'erro' AND pg_temp.corrige('2026-12-07','08:00','08:40') !~ 'erro', 'duas descartadas no mesmo horario');
SELECT pg_temp.espera(pg_temp.corrige('2026-12-07','08:10','08:00') !~ 'erro', 'corrigir para ele traz de volta uma so');
SELECT pg_temp.espera((SELECT count(*)=1 FROM batidas_ponto WHERE data='2026-12-07' AND hora='08:00' AND desconsiderada_em IS NULL), 'uma so vale');

-- estorno quando o horario original ja foi lancado de novo
SELECT pg_temp.lanca('2026-12-08','08:40','entrada') !~ 'erro';
INSERT INTO solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_original,hora_sugerida,tipo_ponto,motivo) VALUES ('00000000-0000-4000-8000-000000000061','00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-08','08:40','08:00','entrada','x');
SELECT pg_temp.rh('UPDATE solicitacoes_ajuste_ponto SET status=''aprovada'' WHERE id=''00000000-0000-4000-8000-000000000061'' RETURNING 1');
SELECT pg_temp.lanca('2026-12-08','08:40','entrada') !~ 'erro';
SELECT pg_temp.espera(pg_temp.rh('UPDATE solicitacoes_ajuste_ponto SET status=''estornada'' WHERE id=''00000000-0000-4000-8000-000000000061'' RETURNING 1')='1', 'estorno com o horario ja lancado de novo');
SELECT pg_temp.espera(pg_temp.vale('2026-12-08')='e08:40m', 'o dia fica com o horario uma vez so: '||pg_temp.vale('2026-12-08'));

-- conferencia do arquivo do relogio
SET LOCAL session_replication_role=replica;
INSERT INTO afdt_importacoes(id, empresa_id, tipo, nome_arquivo) VALUES ('00000000-0000-4000-8000-00000000af09','00000000-0000-4000-8000-0000000000a1','AFDT','teste.txt');
INSERT INTO afdt_divergencias(id,empresa_id,colaborador_id,tipo,data_hora_afdt,importacao_id) SELECT ('00000000-0000-4000-8000-00000000007'||n)::uuid,'00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c4','sem_batida','2026-12-09 12:00-03','00000000-0000-4000-8000-00000000af09' FROM generate_series(1,2) n;
SET LOCAL session_replication_role=origin;
SELECT pg_temp.espera(r !~ 'erro', 'conferencia cria a batida: '||r) FROM (SELECT pg_temp.rh('SELECT public.criar_batida_da_divergencia_afdt(''00000000-0000-4000-8000-000000000071'',''saida'')') r) t;
SELECT pg_temp.espera((SELECT ordem=13 FROM batidas_ponto WHERE data='2026-12-09' AND colaborador_id='00000000-0000-4000-8000-0000000000c4'), 'fora das posicoes do relogio');
SELECT pg_temp.espera(pg_temp.rh('SELECT public.criar_batida_da_divergencia_afdt(''00000000-0000-4000-8000-000000000072'',''saida'')') ~ 'Já existe batida', 'conferencia nao repete horario');
SELECT pg_temp.grava(1,5,'2026-12-09',pg_temp.marca('E1=08:00','S1=12:00')); SELECT pg_temp.processa();
SELECT pg_temp.espera(pg_temp.vale('2026-12-09')='e08:00r s12:00r', 'e o relogio que chega depois entra inteiro: '||pg_temp.vale('2026-12-09'));

-- numero de fabricacao e codigo de acesso
CREATE FUNCTION pg_temp.como(n text, cmd text) RETURNS text LANGUAGE plpgsql AS $$ DECLARE r text; BEGIN
  PERFORM set_config('request.jwt.claims',json_build_object('sub','00000000-0000-4000-8000-00000000000'||n,'role','authenticated')::text,true); SET LOCAL ROLE authenticated;
  EXECUTE cmd INTO r; RESET ROLE; RETURN coalesce(r,'feito'); EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN 'erro: '||SQLERRM; END $$;
SELECT pg_temp.espera(pg_temp.como(n,'SELECT public.definir_numero_relogio(''00000000-0000-4000-8000-0000000000f1'',''00012.34567-8901234 5'')::text') ~ e, 'numero do relogio: usuario '||n) FROM (VALUES ('4','Só o RH'),('3','Só o RH'),('5','Só o RH'),('2','17 dígitos')) x(n,e);
SELECT pg_temp.espera(pg_temp.como('2','SELECT public.definir_numero_relogio(''00000000-0000-4000-8000-0000000000f1'',''00012.34567.890123-4'')::text') !~ 'erro', 'numero do relogio: RH informa');
SELECT pg_temp.espera((SELECT numero_rep='00012345678901234' FROM ponto_rep_dispositivos WHERE id='00000000-0000-4000-8000-0000000000f1') AND (SELECT count(*)=1 FROM audit_log WHERE tabela='ponto_rep_dispositivos' AND dados_novos ? 'numero_rep'), 'numero do relogio: gravado e na trilha');
SELECT pg_temp.espera(pg_temp.como('2','SELECT token_hash FROM public.ponto_rep_dispositivos LIMIT 1') ~ 'permission denied', 'codigo de acesso nao sai para o navegador');
SELECT pg_temp.espera(pg_temp.como('2','SELECT count(numero_rep) FROM public.ponto_rep_dispositivos')='1', 'o RH le o numero');

-- conferencia do AFD: por CPF, na hora de Brasilia, sem mexer no que ja foi resolvido
SET LOCAL session_replication_role=replica;
UPDATE colaboradores SET cpf='111.222.333-44', pis_pasep='123.45678.90-1', data_admissao='2020-01-01' WHERE id='00000000-0000-4000-8000-0000000000c4';
INSERT INTO afdt_importacoes(id, empresa_id, tipo, nome_arquivo) VALUES ('00000000-0000-4000-8000-00000000af10','00000000-0000-4000-8000-0000000000a1','AFD','relogio.txt');
INSERT INTO afdt_registros_raw(importacao_id,empresa_id,nsr,tipo_registro,data_hora_marcacao,cpf,pis) SELECT '00000000-0000-4000-8000-00000000af10','00000000-0000-4000-8000-0000000000a1',n,t,h::timestamptz,c,p FROM (VALUES
  (1,'3','2026-12-09T08:00:00-0300','11122233344',NULL),(2,'3','2026-12-09T12:00:00-0300',NULL,'12345678901'),(3,'7','2026-12-09T15:00:00-0300','11122233344',NULL),(4,'3','2026-12-09T08:00:00-0300','99999999999',NULL),(5,'5','2026-12-09T08:00:00-0300','11122233344',NULL)) x(n,t,h,c,p);
SET LOCAL session_replication_role=origin;
SELECT pg_temp.espera(pg_temp.como(n,'SELECT public.reconciliar_afdt(''00000000-0000-4000-8000-00000000af10'')::text') ~ 'Sem permissão', 'conferir o AFD: usuario '||n||' nao confere') FROM unnest(ARRAY['3','4','5']) n;
SELECT pg_temp.espera(r='(4,2,1,1)', 'AFD conferido por CPF e por PIS, na hora certa: '||r) FROM (SELECT pg_temp.como('2','SELECT public.reconciliar_afdt(''00000000-0000-4000-8000-00000000af10'')::text') r) t;
SELECT pg_temp.espera((SELECT count(*)=2 FROM afdt_divergencias WHERE importacao_id='00000000-0000-4000-8000-00000000af10' AND tipo='ok' AND delta_segundos=0), 'sem diferenca de fuso');
SELECT pg_temp.como('2','SELECT public.resolver_divergencia_afdt(id,''crachá de teste'')::text FROM public.afdt_divergencias WHERE cpf=''99999999999''') !~ 'erro';
SELECT pg_temp.espera(r='(4,3,0,1)', 'conferir de novo mantem o que o RH resolveu: '||r) FROM (SELECT pg_temp.como('2','SELECT public.reconciliar_afdt(''00000000-0000-4000-8000-00000000af10'')::text') r) t;
SELECT pg_temp.espera((SELECT count(*)=1 FROM afdt_divergencias WHERE cpf='99999999999' AND resolvido AND observacao ~ 'crachá'), 'com a observacao dele');
