-- Gravacoes que falhavam: ferias, ponto e diretorio do Gifts, por papel. Cada passo grava a mudanca E a trilha.
-- Roda em BEGIN..ROLLBACK sobre a estrutura real, com pessoas ficticias (ensaio-semente.sql).
CREATE FUNCTION pg_temp.eu(n text) RETURNS void LANGUAGE sql AS
  $$ SELECT set_config('request.jwt.claims', json_build_object('sub','00000000-0000-4000-8000-00000000000'||n,'role','authenticated')::text, true) $$;
CREATE FUNCTION pg_temp.tenta(n text, cmd text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  PERFORM pg_temp.eu(n); SET LOCAL ROLE authenticated;
  EXECUTE cmd; RESET ROLE; RETURN 'feito';
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.confere(titulo text, ok boolean, obtido text) RETURNS text LANGUAGE sql AS
  $$ SELECT CASE WHEN ok THEN 'ok: '||titulo ELSE 'FALHOU: '||titulo||' -> '||coalesce(obtido,'nulo') END $$;
CREATE FUNCTION pg_temp.trilha(acao text, quem text) RETURNS integer LANGUAGE sql AS
  $$ SELECT count(*)::int FROM public.audit_log_unified WHERE action=acao AND user_id=('00000000-0000-4000-8000-00000000000'||quem)::uuid AND empresa_id='00000000-0000-4000-8000-0000000000a1' $$;

INSERT INTO public.periodos_aquisitivos(id,colaborador_id,data_inicio,data_fim,data_limite_concessao,empresa_id)
VALUES ('00000000-0000-4000-8000-0000000000f0','00000000-0000-4000-8000-0000000000c9','2025-01-01','2025-12-31','2026-12-31','00000000-0000-4000-8000-0000000000a1');
INSERT INTO public.ferias_programacao(id,empresa_id,colaborador_id,periodo_aquisitivo_id,ano,mes_previsto,dias_previstos) VALUES
 ('00000000-0000-4000-8000-0000000000e1','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','00000000-0000-4000-8000-0000000000f0',2027,3,30),
 ('00000000-0000-4000-8000-0000000000e2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c3',NULL,2027,5,30);
INSERT INTO public.ferias_coletivas(id,empresa_id,data_inicio,data_fim,dias) VALUES ('00000000-0000-4000-8000-0000000000fc','00000000-0000-4000-8000-0000000000a1','2027-12-20','2028-01-03',15);

-- mover
SELECT pg_temp.confere('mover: '||papel||CASE WHEN pode THEN ' move' ELSE ' nao move' END, (r='feito')=pode AND r !~ 'null value|does not exist', r)
  FROM (SELECT papel, pode, pg_temp.tenta(n, 'SELECT * FROM public.programacao_ferias_mover(''00000000-0000-4000-8000-0000000000e1'',4)') r
          FROM (VALUES ('4','comum',false),('5','RH de outra empresa',false),('3','gestor',true),('2','RH',true),('1','admin',true)) x(n,papel,pode)) t;
SELECT pg_temp.confere('mover: trilha de quem moveu', pg_temp.trilha('MOVER','3')=1 AND pg_temp.trilha('MOVER','2')=1 AND pg_temp.trilha('MOVER','1')=1 AND pg_temp.trilha('MOVER','4')=0, NULL);
SELECT pg_temp.confere('mover: mes trocado', (SELECT mes_previsto=4 FROM public.ferias_programacao WHERE id='00000000-0000-4000-8000-0000000000e1'), NULL);

-- aprovar (gestor) e aprovar (RH)
SELECT pg_temp.confere('aprovar gestor: comum nao aprova', r LIKE 'Apenas gestor/RH%', r) FROM (SELECT pg_temp.tenta('4','SELECT public.programacao_ferias_aprovar_gestor(''00000000-0000-4000-8000-0000000000e1'')') r) t;
SELECT pg_temp.confere('aprovar gestor: gestor aprova', r='feito', r) FROM (SELECT pg_temp.tenta('3','SELECT public.programacao_ferias_aprovar_gestor(''00000000-0000-4000-8000-0000000000e1'')') r) t;
SELECT pg_temp.confere('aprovar RH: gestor nao aprova', r LIKE 'Apenas RH/Admin%', r) FROM (SELECT pg_temp.tenta('3','SELECT public.programacao_ferias_aprovar_rh(''00000000-0000-4000-8000-0000000000e1'')') r) t;
SELECT pg_temp.confere('aprovar RH: RH aprova', r='feito', r) FROM (SELECT pg_temp.tenta('2','SELECT public.programacao_ferias_aprovar_rh(''00000000-0000-4000-8000-0000000000e1'')') r) t;
SELECT pg_temp.confere('aprovar: situacao e trilha', (SELECT status='aprovado_rh' AND aprovado_gestor_por='00000000-0000-4000-8000-000000000003' AND aprovado_rh_por='00000000-0000-4000-8000-000000000002' FROM public.ferias_programacao WHERE id='00000000-0000-4000-8000-0000000000e1') AND pg_temp.trilha('APROVAR_GESTOR','3')=1 AND pg_temp.trilha('APROVAR_RH','2')=1, NULL);

-- rejeitar
SELECT pg_temp.confere('rejeitar: comum nao rejeita', r='Sem permissão', r) FROM (SELECT pg_temp.tenta('4','SELECT public.programacao_ferias_rejeitar(''00000000-0000-4000-8000-0000000000e2'',''x'')') r) t;
SELECT pg_temp.confere('rejeitar: gestor rejeita', r='feito', r) FROM (SELECT pg_temp.tenta('3','SELECT public.programacao_ferias_rejeitar(''00000000-0000-4000-8000-0000000000e2'',''motivo'')') r) t;
SELECT pg_temp.confere('rejeitar: situacao e trilha', (SELECT status='rejeitado' AND rejeitado_motivo='motivo' FROM public.ferias_programacao WHERE id='00000000-0000-4000-8000-0000000000e2') AND pg_temp.trilha('REJEITAR','3')=1, NULL);

-- converter
SELECT pg_temp.confere('converter: gestor nao converte', r LIKE 'Apenas RH/Admin%', r) FROM (SELECT pg_temp.tenta('3','SELECT public.programacao_ferias_converter(''00000000-0000-4000-8000-0000000000e1'')') r) t;
SELECT pg_temp.confere('converter: RH converte', r='feito', r) FROM (SELECT pg_temp.tenta('2','SELECT public.programacao_ferias_converter(''00000000-0000-4000-8000-0000000000e1'')') r) t;
SELECT pg_temp.confere('converter: ferias criadas, ligadas e com trilha', EXISTS (SELECT 1 FROM public.ferias_programacao p JOIN public.ferias f ON f.id=p.ferias_id WHERE p.id='00000000-0000-4000-8000-0000000000e1' AND p.status='convertido' AND f.data_fim-f.data_inicio=29 AND f.dias_gozo=30) AND pg_temp.trilha('CONVERTER','2')=1, NULL);

-- pagamento das ferias criadas
SELECT pg_temp.confere('pagamento: gestor nao confirma', r='FORBIDDEN', r) FROM (SELECT pg_temp.tenta('3',format('SELECT public.registrar_pagamento_ferias(%L,100)',(SELECT ferias_id FROM public.ferias_programacao WHERE id='00000000-0000-4000-8000-0000000000e1'))) r) t;
SELECT pg_temp.confere('pagamento: RH confirma', r='feito', r) FROM (SELECT pg_temp.tenta('2',format('SELECT public.registrar_pagamento_ferias(%L,100)',(SELECT ferias_id FROM public.ferias_programacao WHERE id='00000000-0000-4000-8000-0000000000e1'))) r) t;
SELECT pg_temp.confere('pagamento: trilha gravada', pg_temp.trilha('FERIAS_PAGAMENTO_CONFIRMADO','2')=1, pg_temp.trilha('FERIAS_PAGAMENTO_CONFIRMADO','2')::text);

-- comunicado das ferias coletivas
SELECT pg_temp.confere('comunicado: gestor nao gera', r LIKE 'Apenas RH%', r) FROM (SELECT pg_temp.tenta('3','SELECT public.registrar_comunicado_ferias_coletivas(''00000000-0000-4000-8000-0000000000fc'',''a'',''b'',''c'',''d'',''Sindicato'')') r) t;
SELECT pg_temp.confere('comunicado: RH gera', r='feito', r) FROM (SELECT pg_temp.tenta('2','SELECT public.registrar_comunicado_ferias_coletivas(''00000000-0000-4000-8000-0000000000fc'',''a'',''b'',''c'',''d'',''Sindicato'')') r) t;
SELECT pg_temp.confere('comunicado: gravado e com trilha', (SELECT comunicado_gerado_por='00000000-0000-4000-8000-000000000002' FROM public.ferias_coletivas WHERE id='00000000-0000-4000-8000-0000000000fc') AND pg_temp.trilha('comunicado_gerado','2')=1, NULL);

-- bater ponto pela tela
CREATE FUNCTION pg_temp.bate(pessoa text, h text, t text) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.registrar_batida_ponto(%L,''00000000-0000-4000-8000-0000000000a1'',''2026-12-15'',%L,%L,p_hash_integridade=>''do-aparelho'',p_metadata=>''{"app":"x"}'')',('00000000-0000-4000-8000-0000000000'||pessoa),h,t) $$;
SELECT pg_temp.confere('ponto: '||papel||CASE WHEN pode THEN ' registra' ELSE ' nao registra' END, (r='feito')=pode AND r !~ 'null value|does not exist', r)
  FROM (SELECT papel, pode, pg_temp.tenta(n, pg_temp.bate(pessoa,h,t)) r
          FROM (VALUES ('4','comum, a propria batida','c4','08:00','entrada',true),('4','comum, a do colega','c9','08:00','entrada',false),('3','gestor, a da equipe','c9','08:01','entrada',true),
                       ('2','RH, a de qualquer um','c9','12:00','saida',true),('1','admin','c9','13:00','entrada',true),('5','RH de outra empresa','c9','14:00','saida',false)) x(n,papel,pessoa,h,t,pode)) z;
SELECT pg_temp.confere('ponto: ordem, selo do banco e hash do aparelho guardado', count(*)=3 AND array_agg(ordem ORDER BY hora)=ARRAY[1,2,3] AND bool_and(length(hash_integridade)=64 AND hash_integridade<>'do-aparelho' AND device_metadata @> '{"app":"x","device_hash":"do-aparelho"}'), count(*)::text)
  FROM public.batidas_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9' AND data='2026-12-15';
SELECT pg_temp.confere('ponto: consolidado do dia', (SELECT total_batidas=3 AND entrada_1='08:01' AND saida_1='12:00' AND entrada_2='13:00' FROM public.registros_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9' AND data='2026-12-15'), NULL);
SELECT pg_temp.confere('ponto: mesma batida duas vezes e recusada', r ~ 'duplicate key', r) FROM (SELECT pg_temp.tenta('4', pg_temp.bate('c4','08:00','entrada')) r) t;

-- diretorio para o Promo Gifts
UPDATE public.colaboradores SET nome_social='Nome Social', supervisor_id='00000000-0000-4000-8000-0000000000c3', email='comum@teste.invalid' WHERE id='00000000-0000-4000-8000-0000000000c4';
UPDATE public.colaboradores SET status='desligado', data_desligamento=current_date WHERE id='00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('diretorio: '||n||' nao le', r LIKE 'permission denied%', r) FROM (SELECT n, pg_temp.tenta(n,'SELECT * FROM public.promo_colaboradores_publicos()') r FROM unnest(ARRAY['4','3','2','1']) n) t;
SET LOCAL ROLE service_role;
SELECT CASE WHEN count(*)=2 AND bool_or(nome='Nome Social' AND gestor_nome='Gestor Ficticio' AND email='comum@teste.invalid' AND status='ativo') THEN 'ok: diretorio: servico le quem trabalha, com nome social e gestor' ELSE 'FALHOU: diretorio' END FROM public.promo_colaboradores_publicos();
RESET ROLE;
