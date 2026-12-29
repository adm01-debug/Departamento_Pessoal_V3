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

-- decidir ponto pede o login ligado a um cadastro
INSERT INTO public.colaboradores(id,empresa_id,user_id,nome_completo,cpf,nome_mae,data_admissao,cargo,departamento,salario_base,status) VALUES ('00000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-000000000002','RH Ficticio','77777777777','Mae','2020-01-01','Analista','RH',4000,'ativo');
INSERT INTO public.periodos_aquisitivos(id,colaborador_id,data_inicio,data_fim,data_limite_concessao,empresa_id)
VALUES ('00000000-0000-4000-8000-0000000000f0','00000000-0000-4000-8000-0000000000c9','2025-01-01','2025-12-31','2026-12-31','00000000-0000-4000-8000-0000000000a1');
INSERT INTO public.ferias_programacao(id,empresa_id,colaborador_id,periodo_aquisitivo_id,ano,mes_previsto,dias_previstos) VALUES
 ('00000000-0000-4000-8000-0000000000e1','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','00000000-0000-4000-8000-0000000000f0',2027,3,30),
 ('00000000-0000-4000-8000-0000000000e2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9',NULL,2027,5,30);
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
CREATE FUNCTION pg_temp.bate(pessoa text, h text, t text, motivo text DEFAULT NULL) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.registrar_batida_ponto(%L,''00000000-0000-4000-8000-0000000000a1'',''2026-12-15'',%L,%L,p_hash_integridade=>''do-aparelho'',p_metadata=>%L)',('00000000-0000-4000-8000-0000000000'||pessoa),h,t,jsonb_strip_nulls(jsonb_build_object('app','x','motivo_ajuste',motivo,'solicitacao_ajuste_id',CASE WHEN motivo IS NULL THEN 'forjado' END))) $$;
SELECT pg_temp.confere('ponto: '||papel||CASE WHEN pode THEN ' registra' ELSE ' nao registra' END, (r='feito')=pode AND r !~ 'null value|does not exist', r)
  FROM (SELECT papel, pode, pg_temp.tenta(n, pg_temp.bate(pessoa,h,t,motivo)) r
          FROM (VALUES ('2','RH, com motivo, data e hora','c9','08:01','entrada',true,'esqueceu'),('2','RH, outra do dia','c9','12:00','saida',true,'esqueceu'),('3','gestor, com motivo, a da equipe','c9','13:00','entrada',false,'esqueceu'),('2','RH, a terceira do dia','c9','13:00','entrada',true,'esqueceu'),('2','RH, a do comum','c4','08:00','entrada',true,'esqueceu'),
                       ('4','comum, com motivo, a propria','c4','03:34','entrada',false,'eu quero'),('3','gestor, com motivo, a propria','c3','03:34','entrada',false,'eu quero'),
                       ('4','comum, a propria','c4','03:33','entrada',true,NULL),('4','comum, a do colega','c9','03:33','entrada',false,NULL),('3','gestor, a da equipe','c9','03:33','entrada',false,NULL),('2','RH, sem o PIN da pessoa','c3','03:33','entrada',false,NULL),('5','RH de outra empresa','c9','14:00','saida',false,NULL)) x(n,papel,pessoa,h,t,pode,motivo)) z;
-- quiosque: a conta do RH bate com o PIN da pessoa, conferido agora por ela mesma; cada PIN vale uma batida
INSERT INTO public.colaboradores_pin(colaborador_id,pin_hash) VALUES ('00000000-0000-4000-8000-0000000000c3',extensions.crypt('1234',extensions.gen_salt('bf'))),('00000000-0000-4000-8000-0000000000c9',extensions.crypt('1234',extensions.gen_salt('bf')));
SELECT pg_temp.confere('ponto: quiosque, '||caso, r ~ espera, r) FROM (SELECT ordem, caso, espera, pg_temp.tenta(n,c) r FROM (VALUES
  (1,'2','PIN errado','feito','SELECT public.verificar_pin_quiosque(''00000000-0000-4000-8000-0000000000c3'',''9999'')'),(2,'2','PIN errado nao libera','PIN dela',pg_temp.bate('c3','03:33','entrada')),
  (3,'2','PIN certo','feito','SELECT public.verificar_pin_quiosque(''00000000-0000-4000-8000-0000000000c3'',''1234'')'),(4,'2','PIN de uma pessoa nao vale para outra','PIN dela',pg_temp.bate('c9','03:33','entrada')),(5,'2','com o PIN registra','^feito$',pg_temp.bate('c3','03:33','entrada')),
  (6,'2','o mesmo PIN nao vale duas vezes','PIN dela',pg_temp.bate('c3','03:34','saida')),(7,'2','PIN certo de novo','feito','SELECT public.verificar_pin_quiosque(''00000000-0000-4000-8000-0000000000c9'',''1234'')'),
  (8,'3','PIN conferido pela conta do RH nao vale na do gestor','PIN dela',pg_temp.bate('c9','03:35','entrada'))) x(ordem,n,caso,espera,c) ORDER BY ordem) z;
UPDATE public.colaboradores_pin SET conferido_em = now() - interval '3 minutes' WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('ponto: quiosque, PIN conferido ha 3 minutos nao vale', r ~ 'PIN dela', r) FROM (SELECT pg_temp.tenta('2', pg_temp.bate('c9','03:33','entrada')) r) t;
SELECT pg_temp.confere('ponto: sem motivo vale a hora do servidor, para todos', count(*)=2 AND bool_and(data=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND hora=date_trunc('minute', now() AT TIME ZONE 'America/Sao_Paulo')::time), count(*)::text)
  FROM public.batidas_ponto WHERE data<>'2026-12-15' AND origem='web' AND NOT device_metadata ? 'solicitacao_ajuste_id';
SELECT pg_temp.confere('ponto: ordem, selo do banco e hash do aparelho guardado', count(*)=3 AND array_agg(ordem ORDER BY hora)=ARRAY[13,14,15] AND bool_and(length(hash_integridade)=64 AND hash_integridade<>'do-aparelho' AND device_metadata @> '{"app":"x","device_hash":"do-aparelho"}'), count(*)::text)
  FROM public.batidas_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9' AND data='2026-12-15';
SELECT pg_temp.confere('ponto: consolidado do dia', (SELECT total_batidas=3 AND entrada_1='08:01' AND saida_1='12:00' AND entrada_2='13:00' FROM public.registros_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9' AND data='2026-12-15'), NULL);
SELECT pg_temp.confere('ponto: tipo que nao existe e recusado', r ~ 'Tipo de batida', r) FROM (SELECT pg_temp.tenta('4', pg_temp.bate('c4','08:00','xpto')) r) t;
SELECT pg_temp.confere('ponto: mesma batida duas vezes e recusada', r ~ 'duplicate key', r) FROM (SELECT pg_temp.tenta('2', pg_temp.bate('c4','08:00','entrada','de novo')) r) t;

-- medida disciplinar: contestar, responder e dar ciencia pelo link
SET LOCAL session_replication_role=replica;
INSERT INTO public.medidas_disciplinares(id,empresa_id,colaborador_id,tipo,data_ocorrencia,descricao,status_workflow)
SELECT ('00000000-0000-4000-8000-0000000000d'||n)::uuid,'00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c4','advertencia',current_date-n,'x','aplicada' FROM generate_series(1,2) n;
INSERT INTO public.medidas_ciencia_tokens(medida_id,empresa_id,colaborador_id,token) VALUES ('00000000-0000-4000-8000-0000000000d2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c4','token-ficticio');
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('medida: gestor nao contesta pela pessoa', r='apenas_o_colaborador_pode_contestar', r) FROM (SELECT pg_temp.tenta('3','SELECT public.medida_contestar(''00000000-0000-4000-8000-0000000000d1'',''texto da contestacao'')') r) t;
SELECT pg_temp.confere('medida: a pessoa contesta', r='feito', r) FROM (SELECT pg_temp.tenta('4','SELECT public.medida_contestar(''00000000-0000-4000-8000-0000000000d1'',''texto da contestacao'')') r) t;
SELECT pg_temp.confere('medida: gestor nao responde', r='apenas_rh_ou_admin_pode_responder', r) FROM (SELECT pg_temp.tenta('3','SELECT public.medida_responder_contestacao(''00000000-0000-4000-8000-0000000000d1'',''texto da resposta'',true)') r) t;
SELECT pg_temp.confere('medida: RH responde', r='feito', r) FROM (SELECT pg_temp.tenta('2','SELECT public.medida_responder_contestacao(''00000000-0000-4000-8000-0000000000d1'',''texto da resposta'',true)') r) t;
SELECT pg_temp.confere('medida: trilha com quem, de e para', string_agg(right(ator_id::text,1)||':'||de_status||'>'||para_status, ' ' ORDER BY created_at, de_status)='4:aplicada>contestada 2:contestada>arquivada', string_agg(right(ator_id::text,1)||':'||de_status||'>'||para_status,' '))
  FROM public.medidas_disciplinares_workflow_log WHERE medida_id='00000000-0000-4000-8000-0000000000d1' AND ator_id IS NOT NULL AND acao LIKE 'contesta%';
CREATE FUNCTION pg_temp.visitante(cmd text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v text; BEGIN PERFORM set_config('request.jwt.claims','{"role":"anon"}',true); SET LOCAL ROLE anon; EXECUTE cmd INTO v; RESET ROLE; RETURN v; EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
SELECT pg_temp.confere('ciencia pelo link: a pagina abre', r LIKE '%"valid": true%' AND r LIKE '%Comum Ficticio%', r) FROM (SELECT pg_temp.visitante('SELECT public.medida_consultar_por_token(''token-ficticio'')::text') r) t;
SELECT pg_temp.confere('ciencia pelo link: registra', r LIKE '%"success": true%', r) FROM (SELECT pg_temp.visitante('SELECT public.medida_registrar_ciencia_publica(''token-ficticio'',''recusa'',''motivo com dez letras'')::text') r) t;
SELECT pg_temp.confere('ciencia pelo link: o mesmo link nao vale duas vezes', r LIKE '%"success": false%', r) FROM (SELECT pg_temp.visitante('SELECT public.medida_registrar_ciencia_publica(''token-ficticio'',''ciencia'')::text') r) t;
SELECT pg_temp.confere('ciencia pelo link: trilha e um aviso por pessoa do RH', (SELECT count(*)=1 AND bool_and(de_status='aplicada' AND para_status='aplicada' AND ator_id IS NULL AND observacao LIKE 'Pelo link. Selo %') FROM public.medidas_disciplinares_workflow_log WHERE medida_id='00000000-0000-4000-8000-0000000000d2' AND acao='ciencia_recusa')
  AND (SELECT count(*)=2 AND count(DISTINCT user_id)=2 FROM public.notificacoes WHERE entidade_tipo='medida_disciplinar' AND entidade_id='00000000-0000-4000-8000-0000000000d2' AND titulo='Recusa de assinatura registrada'), NULL);

-- registrar e aplicar suspensao e justa causa
SELECT pg_temp.confere('medida: RH registra suspensao', r='feito', r) FROM (SELECT pg_temp.tenta('2','INSERT INTO public.medidas_disciplinares(id,empresa_id,colaborador_id,tipo,data_ocorrencia,descricao,status_workflow,dias_suspensao) VALUES (''00000000-0000-4000-8000-0000000000d5'',''00000000-0000-4000-8000-0000000000a1'',''00000000-0000-4000-8000-0000000000c4'',''suspensao'',current_date-8,''x'',''rascunho'',2)') r) t;
SELECT pg_temp.confere('medida: alerta so para o RH e o administrador da empresa', count(*)=2 AND count(DISTINCT user_id)=2 AND bool_and(empresa_id='00000000-0000-4000-8000-0000000000a1' AND right(user_id::text,1) IN ('1','2')), count(*)::text) FROM public.notificacoes WHERE entidade_id='00000000-0000-4000-8000-0000000000d5' AND tipo='alerta';
SET LOCAL session_replication_role=replica;
INSERT INTO public.medidas_disciplinares(id,empresa_id,colaborador_id,tipo,data_ocorrencia,descricao,status_workflow,dias_suspensao) VALUES
 ('00000000-0000-4000-8000-0000000000d3','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','suspensao',current_date-5,'x','aguardando_juridico',3),
 ('00000000-0000-4000-8000-0000000000d4','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','justa_causa',current_date-3,'x','aguardando_juridico',NULL);
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('medida: aplicar '||t, r='feito', r) FROM (VALUES ('suspensao','d3'),('justa causa','d4')) x(t,id), LATERAL (SELECT pg_temp.tenta('2',format('SELECT public.medida_aprovar(%L)','00000000-0000-4000-8000-0000000000'||id)) r) y;
SELECT pg_temp.confere('medida: eSocial em rascunho, com o nome', (SELECT string_agg(tipo_evento||' '||status||' '||(dados#>>'{colaborador,nome}'),', ' ORDER BY tipo_evento) FROM public.esocial_eventos)='S-2206 rascunho Outro Ficticio, S-2299 rascunho Outro Ficticio', (SELECT string_agg(tipo_evento||' '||status,', ') FROM public.esocial_eventos));
CREATE FUNCTION pg_temp.evento(n text) RETURNS text LANGUAGE plpgsql AS $$ DECLARE r jsonb; BEGIN PERFORM pg_temp.eu(n); SET LOCAL ROLE authenticated; r := public.enfileirar_esocial_medida_disciplinar('00000000-0000-4000-8000-0000000000d4'); RESET ROLE; RETURN coalesce(r->>'erro','sem erro'); END $$;
SELECT pg_temp.confere('medida: usuario '||n||' nao pede evento do eSocial', r='sem_permissao', r) FROM (SELECT n, pg_temp.evento(n) r FROM unnest(ARRAY['4','3','5']) n) t;
SELECT pg_temp.confere('medida: RH pede evento do eSocial', r<>'sem_permissao', r) FROM (SELECT pg_temp.evento('2') r) t;
SELECT pg_temp.confere('medida: afastamento e desligamento criados, sem erro de integracao', count(*) FILTER (WHERE tipo_integracao IN ('afastamento','desligamento') AND status='aplicado')=2 AND count(*) FILTER (WHERE status='erro')=0, string_agg(tipo_integracao||' '||status||' '||coalesce(detalhes->>'erro',''),'; ')) FROM public.medidas_disciplinares_integracao;

-- pedido de ajuste de ponto: criar, decidir e virar batida na mesma transacao
SET LOCAL session_replication_role=replica;
INSERT INTO public.profiles(id,user_id) VALUES ('00000000-0000-4000-8000-000000000093','00000000-0000-4000-8000-000000000003');
SET LOCAL session_replication_role=origin;
CREATE FUNCTION pg_temp.pede(n text, pedido text, pessoa text, h text, tipo text, situacao text DEFAULT 'pendente') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(n, format('INSERT INTO public.solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_sugerida,tipo_ponto,motivo,status) VALUES (%L,%L,''00000000-0000-4000-8000-0000000000a1'',''2026-12-15'',%L,%L,''esqueci'',%L)','00000000-0000-4000-8000-0000000000'||pedido,'00000000-0000-4000-8000-0000000000'||pessoa,h,tipo,situacao)) $$;
CREATE FUNCTION pg_temp.decide(n text, pedido text, situacao text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE k int; r text; BEGIN PERFORM pg_temp.eu(n); SET LOCAL ROLE authenticated;
  -- o gestor nao le nem grava a tabela: decide pela porta da equipe
  IF n='3' THEN PERFORM public.decidir_pedido_da_equipe('ajuste_ponto',('00000000-0000-4000-8000-0000000000'||pedido)::uuid,situacao='aprovada','motivo da recusa'); k:=1; ELSE
  UPDATE public.solicitacoes_ajuste_ponto s SET status=situacao WHERE s.id=('00000000-0000-4000-8000-0000000000'||pedido)::uuid; GET DIAGNOSTICS k=ROW_COUNT; END IF; RESET ROLE; RETURN k||' linha';
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.batidas_de(pedido text) RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM public.batidas_ponto WHERE device_metadata->>'solicitacao_ajuste_id'='00000000-0000-4000-8000-0000000000'||pedido $$;
SELECT pg_temp.confere('ajuste: a pessoa pede o proprio', r='feito', r) FROM (SELECT pg_temp.pede('4','a7','c4','12:05','saida') r) t;
SELECT pg_temp.confere('ajuste: a pessoa nao pede pelo colega', r LIKE '%row-level security%', r) FROM (SELECT pg_temp.pede('4','a9','c9','12:05','saida') r) t;
SELECT pg_temp.confere('ajuste: o pedido nao nasce aprovado', r LIKE '%row-level security%', r) FROM (SELECT pg_temp.pede('4','a9','c4','12:06','saida','aprovada') r) t;
SELECT pg_temp.confere('ajuste: a pessoa nao aprova o proprio', r LIKE '%row-level security%' AND pg_temp.batidas_de('a7')=0, r) FROM (SELECT pg_temp.decide('4','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: pendente nao vira batida', r LIKE 'Apenas solicita%', r) FROM (SELECT pg_temp.tenta('2','SELECT public.processar_ajuste_aprovado(''00000000-0000-4000-8000-0000000000a7'')') r) t;
SELECT pg_temp.confere('ajuste: RH de outra empresa nao decide', r='0 linha', r) FROM (SELECT pg_temp.decide('5','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: gestor aprova e a batida nasce junto', r='1 linha', r) FROM (SELECT pg_temp.decide('3','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: batida com quem aprovou, selo e o dia como estava', count(*)=1 AND bool_and(origem='ajuste_manual' AND ordem=14 AND ajustado AND right(ajustado_por,1)='3' AND motivo_ajuste='esqueci' AND length(hash_integridade)=64 AND device_metadata->'batidas_antes'='["08:00 entrada"]'), count(*)::text)
  FROM public.batidas_ponto WHERE device_metadata->>'solicitacao_ajuste_id'='00000000-0000-4000-8000-0000000000a7';
SELECT pg_temp.confere('ajuste: o pedido guarda quem e quando, e a trilha a mudanca', (SELECT right(aprovado_por::text,2)='93' AND right(analisado_por::text,1)='3' AND data_analise IS NOT NULL FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a7')
  AND EXISTS (SELECT 1 FROM public.audit_log WHERE tabela='solicitacoes_ajuste_ponto' AND registro_id::text='00000000-0000-4000-8000-0000000000a7' AND dados_anteriores->>'status'='pendente' AND dados_novos->>'status'='aprovada' AND right(user_id::text,1)='3'), NULL);
SELECT pg_temp.confere('ajuste: aprovar duas vezes nao cria outra batida', pg_temp.batidas_de('a7')=1, r) FROM (SELECT pg_temp.decide('3','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: a tela chamar de novo nao duplica nem falha', r='feito' AND pg_temp.batidas_de('a7')=1, r) FROM (SELECT pg_temp.tenta('3','SELECT public.processar_ajuste_aprovado(''00000000-0000-4000-8000-0000000000a7'')') r) t;
SELECT pg_temp.confere('ajuste: gestor pede o proprio, mas nao decide', p='feito' AND r ~ 'não espera a sua decisão' AND pg_temp.batidas_de('a8')=0, p||' / '||r) FROM (SELECT pg_temp.pede('3','a8','c3','08:10','entrada') p) x, LATERAL (SELECT pg_temp.decide('3','a8','rejeitada') r WHERE p IS NOT NULL) t;
SELECT pg_temp.confere('ajuste: RH decide o do gestor', r='1 linha' AND pg_temp.batidas_de('a8')=1, r) FROM (SELECT pg_temp.decide('2','a8','aprovada') r) t;
SELECT pg_temp.pede('4','a5','c4','12:05','saida') IS NOT NULL;
SELECT pg_temp.confere('ajuste: batida repetida desfaz a aprovacao', r ~ 'Já existe saída às 12:05' AND (SELECT status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a5'), r) FROM (SELECT pg_temp.decide('2','a5','aprovada') r) t;
SELECT pg_temp.confere('ajuste: a pessoa cancela o proprio pendente', r='1 linha', r) FROM (SELECT pg_temp.decide('4','a5','cancelada') r) t;

-- tentativas de burlar
SELECT pg_temp.pede('4','a4','c4','17:00','saida') IS NOT NULL;
SELECT pg_temp.confere('ajuste: '||t, r ~ e AND pg_temp.batidas_de('a4')=0 AND (SELECT status='pendente' AND hora_sugerida='17:00' AND right(colaborador_id::text,2)='c4' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a4'), r) FROM (VALUES
  ('gestor nao troca a pessoa do pedido pela dele','UPDATE public.solicitacoes_ajuste_ponto SET colaborador_id=''00000000-0000-4000-8000-0000000000c3'', status=''aprovada'' WHERE id=''00000000-0000-4000-8000-0000000000a4''','row-level|nao muda de pessoa|^feito$'),
  ('gestor nao muda a hora pedida ao aprovar','UPDATE public.solicitacoes_ajuste_ponto SET hora_sugerida=''06:00'', status=''aprovada'' WHERE id=''00000000-0000-4000-8000-0000000000a4''','So a pessoa muda|^feito$')) x(t,c,e), LATERAL (SELECT pg_temp.tenta('3',c) r) y;
SELECT pg_temp.confere('ajuste: '||t, r ~ e AND pg_temp.batidas_de('a4')=0, r) FROM (VALUES
  ('gestor nao troca a pessoa do pedido pela dele','UPDATE public.solicitacoes_ajuste_ponto SET colaborador_id=''00000000-0000-4000-8000-0000000000c3'', status=''aprovada'' WHERE id=''00000000-0000-4000-8000-0000000000a4''','row-level|nao muda de pessoa'),
  ('gestor nao muda a hora pedida ao aprovar','UPDATE public.solicitacoes_ajuste_ponto SET hora_sugerida=''06:00'', status=''aprovada'' WHERE id=''00000000-0000-4000-8000-0000000000a4''','So a pessoa muda')) x(t,c,e), LATERAL (SELECT pg_temp.tenta('3',c) r) y;
SELECT set_config('request.jwt.claims','',true) IS NULL; -- preparo sem pessoa logada: a ligacao da conta e do administrador
UPDATE public.colaboradores SET user_id=NULL, email='gestor@teste.invalid' WHERE id='00000000-0000-4000-8000-0000000000c3';
INSERT INTO public.solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_sugerida,tipo_ponto,motivo,status) VALUES ('00000000-0000-4000-8000-0000000000a3','00000000-0000-4000-8000-0000000000c3','00000000-0000-4000-8000-0000000000a1','2026-12-15','18:00','saida','x','pendente');
SELECT pg_temp.confere('ajuste: gestor sem cadastro ligado ao login tambem nao decide o proprio', r ~ 'não espera a sua decisão', r) FROM (SELECT pg_temp.decide('3','a3','aprovada') r) t;
SELECT pg_temp.confere('ajuste: gestor sem cadastro ligado ao login tambem nao decide o proprio', r='0 linha', r) FROM (SELECT pg_temp.decide('3','a3','aprovada') r) t;
SELECT set_config('request.jwt.claims','',true) IS NULL;
UPDATE public.colaboradores SET user_id='00000000-0000-4000-8000-000000000003' WHERE id='00000000-0000-4000-8000-0000000000c3';
SELECT pg_temp.confere('ajuste: a pessoa nao se carimba como aprovada', r='feito' AND (SELECT aprovado_por IS NULL AND status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a4'), r) FROM (SELECT pg_temp.tenta('4','UPDATE public.solicitacoes_ajuste_ponto SET aprovado_por=auth.uid(), hora_sugerida=''17:05'' WHERE id=''00000000-0000-4000-8000-0000000000a4''') r) t;

-- quem grava o ponto: direto na tabela, ninguem; e cada caminho oficial continua funcionando
CREATE FUNCTION pg_temp.dia(pessoa text, d date) RETURNS text LANGUAGE sql AS $$
  SELECT total_batidas||': '||concat_ws(' ',entrada_1||'-'||coalesce(saida_1::text,'?'),entrada_2||'-'||coalesce(saida_2::text,'?'),entrada_3||'-'||coalesce(saida_3::text,'?')) FROM public.registros_ponto WHERE colaborador_id=('00000000-0000-4000-8000-0000000000'||pessoa)::uuid AND data=d $$;
SELECT pg_temp.confere('porta: '||papel||' nao '||o, r LIKE 'permission denied for table%', r) FROM (VALUES ('4','comum'),('3','gestor'),('2','RH'),('1','admin')) p(n,papel),
  (VALUES ('inclui batida','INSERT INTO public.batidas_ponto(colaborador_id,empresa_id,data,hora,ordem,tipo) VALUES (''00000000-0000-4000-8000-0000000000c4'',''00000000-0000-4000-8000-0000000000a1'',''2026-12-15'',''05:00'',90,''entrada'')'),
          ('muda a hora da batida','UPDATE public.batidas_ponto SET hora=''05:00'' WHERE colaborador_id=''00000000-0000-4000-8000-0000000000c4'''),
          ('apaga batida','DELETE FROM public.batidas_ponto WHERE colaborador_id=''00000000-0000-4000-8000-0000000000c4'''),
          ('inclui resumo do dia','INSERT INTO public.registros_ponto(colaborador_id,empresa_id,data) VALUES (''00000000-0000-4000-8000-0000000000c4'',''00000000-0000-4000-8000-0000000000a1'',''2026-12-01'')'),
          ('muda a hora do resumo','UPDATE public.registros_ponto SET entrada_1=''05:00'' WHERE colaborador_id=''00000000-0000-4000-8000-0000000000c4'''),
          ('apaga resumo do dia','DELETE FROM public.registros_ponto WHERE colaborador_id=''00000000-0000-4000-8000-0000000000c4''')) c(o,cmd),
  LATERAL (SELECT pg_temp.tenta(n,cmd) r) y;
CREATE FUNCTION pg_temp.aprova_dia(n text, pessoa text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE k int; BEGIN PERFORM pg_temp.eu(n); SET LOCAL ROLE authenticated;
  UPDATE public.registros_ponto SET aprovado=true, aprovado_por='00000000-0000-4000-8000-000000000001', aprovado_em='2020-01-01' WHERE colaborador_id=('00000000-0000-4000-8000-0000000000'||pessoa)::uuid AND data='2026-12-15'; GET DIAGNOSTICS k=ROW_COUNT; RESET ROLE; RETURN k||' linha';
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
SELECT pg_temp.confere('resumo do dia: '||t, pg_temp.aprova_dia(n,p)=e, NULL) FROM (VALUES (1,'comum nao aprova o proprio','4','c4','0 linha'),(2,'gestor nao aprova o proprio','3','c3','0 linha'),(3,'RH de outra empresa nao aprova','5','c4','0 linha'),(4,'gestor nao aprova direto na tabela','3','c4','0 linha'),(6,'RH aprova o da equipe','2','c4','1 linha'),(5,'RH aprova o do gestor','2','c3','1 linha')) x(i,t,n,p,e) ORDER BY i;
SELECT pg_temp.confere('resumo do dia: quem aprovou e quando saem do banco', aprovado AND right(aprovado_por::text,1)='2' AND aprovado_em>now()-interval '1 hour', aprovado_por::text) FROM public.registros_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c4' AND data='2026-12-15';

-- corrigir batida: 08:40 vira 08:00, a original fica guardada e o dia passa a contar 8 horas
SELECT pg_temp.tenta('2', replace(pg_temp.bate('c9',h,t,'lancamento'),'2026-12-15','2026-12-16')) IS NOT NULL FROM (VALUES ('08:40','entrada'),('12:00','saida'),('13:00','entrada'),('17:00','saida')) x(h,t);
CREATE FUNCTION pg_temp.corrige(n text, pessoa text, d text, de text, para text, tipo text, motivo text) RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(n, format('SELECT public.corrigir_batida_ponto(%L,%L,%L,%L)', (SELECT id FROM public.batidas_ponto WHERE colaborador_id=('00000000-0000-4000-8000-0000000000'||pessoa)::uuid AND data=d::date AND hora=de::time ORDER BY desconsiderada_em NULLS FIRST LIMIT 1), motivo, para, tipo)) $$;
SELECT pg_temp.confere('corrigir: '||t, pg_temp.corrige(n,'c9','2026-12-16','08:40',para,tp,m) ~ e, pg_temp.dia('c9','2026-12-16')) FROM (VALUES (1,'comum nao corrige','4','08:00',NULL,'motivo','Sem permiss'),(2,'RH de outra empresa nao corrige','5','08:00',NULL,'motivo','Sem permiss'),
  (3,'sem motivo nao corrige','2','08:00',NULL,'  ','Informe o motivo'),(4,'igual a atual nao corrige','2','08:40',NULL,'motivo','igual'),(5,'tipo invalido','2',NULL,'pausa','motivo','inv.lido'),(6,'gestor nao corrige a da equipe, decide o pedido dela','3','08:00',NULL,'relogio atrasado','Sem permiss'),(7,'RH corrige','2','08:00',NULL,'relogio atrasado','^feito$'),(8,'corrigida nao se corrige de novo','2','07:00',NULL,'motivo','j. foi corrigida')) x(i,t,n,para,tp,m,e) ORDER BY i;
SELECT pg_temp.confere('corrigir: o dia conta a hora nova', pg_temp.dia('c9','2026-12-16')='4: 08:00:00-12:00:00 13:00:00-17:00:00', pg_temp.dia('c9','2026-12-16'));
SELECT pg_temp.confere('corrigir: a original continua guardada, com quem, quando e a que vale', count(*)=1, count(*)::text) FROM public.batidas_ponto a JOIN public.batidas_ponto b ON b.id=a.substituida_por WHERE a.data='2026-12-16' AND a.hora='08:40' AND a.desconsiderada_em IS NOT NULL AND right(a.desconsiderada_por::text,1)='2' AND b.hora='08:00' AND b.ajustado AND b.motivo_ajuste='relogio atrasado';
SELECT pg_temp.confere('corrigir: trilha com antes, depois, quem e motivo', count(*)=2, count(*)::text) FROM public.ponto_auditoria WHERE justificativa='relogio atrasado' AND right(usuario_id::text,1)='2';
SELECT pg_temp.confere('corrigir: consultas e espelho contam so a que vale', (SELECT count(*)=4 FROM public.vw_batidas_dia WHERE data='2026-12-16') AND (SELECT total_batidas=4 AND primeira_entrada='08:00:00' FROM public.vw_batidas_resumo WHERE data='2026-12-16') AND NOT EXISTS (SELECT 1 FROM public.excecoes_ponto WHERE data='2026-12-16'), NULL);
SELECT pg_temp.confere('corrigir: voltar a hora antiga traz a mesma batida', pg_temp.corrige('2','c9','2026-12-16','08:00','08:40',NULL,'estava certa')='feito' AND pg_temp.dia('c9','2026-12-16')='4: 08:40:00-12:00:00 13:00:00-17:00:00' AND (SELECT count(*)=5 FROM public.batidas_ponto WHERE data='2026-12-16'), pg_temp.dia('c9','2026-12-16'));
SELECT pg_temp.confere('corrigir: gestor nao corrige a propria', pg_temp.corrige('3','c3','2026-12-15','08:10','07:00',NULL,'motivo') ~ 'Sem permiss', NULL);
SELECT pg_temp.confere('corrigir: tirar uma batida sem apagar', pg_temp.corrige('2','c9','2026-12-16','17:00',NULL,NULL,'batida em dobro')='feito' AND pg_temp.dia('c9','2026-12-16')='3: 08:40:00-12:00:00 13:00:00-?', pg_temp.dia('c9','2026-12-16'));

-- pedido de ajuste: faltou a primeira entrada; e corrigir a hora pelo pedido; e estornar
SELECT pg_temp.tenta('2', replace(pg_temp.bate('c4',h,t,'lancamento'),'2026-12-15','2026-12-17')) IS NOT NULL FROM (VALUES ('12:00','saida'),('13:00','entrada'),('17:00','saida')) x(h,t);
INSERT INTO public.solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_original,hora_sugerida,tipo_ponto,motivo) VALUES
 ('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-17',NULL,'08:40','entrada','faltou a entrada'),
 ('00000000-0000-4000-8000-000000000042','00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-17','08:40','08:00','entrada','cheguei as 8'),
 ('00000000-0000-4000-8000-000000000043','00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-17','06:00','06:10','entrada','nao existe');
SELECT pg_temp.confere('ajuste: a entrada que faltava entra no lugar dela', pg_temp.decide('3','41','aprovada')='1 linha' AND pg_temp.dia('c4','2026-12-17')='4: 08:40:00-12:00:00 13:00:00-17:00:00', pg_temp.dia('c4','2026-12-17'));
SELECT pg_temp.confere('ajuste: corrigir a hora troca a batida e nao soma outra', pg_temp.decide('3','42','aprovada')='1 linha' AND pg_temp.dia('c4','2026-12-17')='4: 08:00:00-12:00:00 13:00:00-17:00:00', pg_temp.dia('c4','2026-12-17'));
SELECT pg_temp.confere('ajuste: a batida anterior continua guardada', count(*)=5 AND count(*) FILTER (WHERE desconsiderada_em IS NOT NULL)=1, count(*)::text) FROM public.batidas_ponto WHERE data='2026-12-17';
SELECT pg_temp.confere('ajuste: batida que nao existe nao se corrige, e o pedido segue pendente', pg_temp.decide('3','43','aprovada') ~ 'batida às 06:00' AND (SELECT status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-000000000043'), NULL);
SELECT pg_temp.confere('ajuste: a pessoa nao estorna', pg_temp.decide('4','42','estornada') ~ '0 linha|row-level' AND pg_temp.dia('c4','2026-12-17')='4: 08:00:00-12:00:00 13:00:00-17:00:00', NULL);
SELECT pg_temp.confere('ajuste: estornar devolve a batida anterior', pg_temp.decide('2','42','estornada')='1 linha' AND pg_temp.dia('c4','2026-12-17')='4: 08:40:00-12:00:00 13:00:00-17:00:00', pg_temp.dia('c4','2026-12-17'));
SELECT pg_temp.confere('ajuste: estornar o que incluiu tira a batida, sem apagar', pg_temp.decide('2','41','estornada')='1 linha' AND pg_temp.dia('c4','2026-12-17') LIKE '3: %' AND (SELECT count(*)=5 FROM public.batidas_ponto WHERE data='2026-12-17'), pg_temp.dia('c4','2026-12-17'));

-- ida e volta na mesma batida, e estorno na ordem errada
SELECT pg_temp.tenta('2', replace(pg_temp.bate('c4',h,t,'lancamento'),'2026-12-15','2026-12-14')) IS NOT NULL FROM (VALUES ('08:40','entrada'),('12:00','saida')) x(h,t);
INSERT INTO public.solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_original,hora_sugerida,tipo_ponto,motivo) VALUES
 ('00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-14','08:40','08:00','entrada','ida'),
 ('00000000-0000-4000-8000-000000000052','00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-14','08:00','08:40','entrada','volta');
SELECT pg_temp.confere('estorno: '||t, pg_temp.decide('2',p,st) ~ e AND pg_temp.dia('c4','2026-12-14')='2: '||h||':00-12:00:00', pg_temp.dia('c4','2026-12-14')) FROM (VALUES
  (1,'ida aprovada','51','aprovada','1 linha','08:00'),(2,'volta aprovada','52','aprovada','1 linha','08:40'),(3,'o mais antigo primeiro e recusado','51','estornada','corrigida depois','08:40'),
  (4,'o mais novo devolve a ida','52','estornada','1 linha','08:00'),(5,'e a ida devolve a original','51','estornada','1 linha','08:40')) x(i,t,p,st,e,h) ORDER BY i;
SELECT pg_temp.pede('4','53','c4','07:30','entrada') IS NOT NULL;
UPDATE public.solicitacoes_ajuste_ponto SET data_ponto='2026-12-13' WHERE id='00000000-0000-4000-8000-000000000053';
SELECT pg_temp.confere('estorno: aprovado, corrigido e trazido de volta pelo RH', pg_temp.decide('2','53','aprovada')='1 linha' AND pg_temp.corrige('2','c4','2026-12-13','07:30','07:00',NULL,'motivo')='feito' AND pg_temp.corrige('2','c4','2026-12-13','07:00','07:30',NULL,'motivo')='feito', NULL);
SELECT pg_temp.confere('estorno: a correcao mais nova do RH nao se desfaz pelo pedido', pg_temp.decide('2','53','estornada') ~ 'corrigida depois', NULL);
SELECT pg_temp.confere('ajuste: chamar de novo depois da correcao nao cria outra', r='feito', r) FROM (SELECT pg_temp.tenta('2','SELECT public.processar_ajuste_aprovado(''00000000-0000-4000-8000-000000000053'')') r) t;
SELECT pg_temp.confere('estorno: o dia segue com uma batida so', pg_temp.dia('c4','2026-12-13') LIKE '1: 07:30:00%', pg_temp.dia('c4','2026-12-13'));
SELECT pg_temp.confere('corrigir: para um horario que ja existe avisa em portugues', pg_temp.corrige('2','c4','2026-12-14','12:00','08:40','entrada','motivo') ~ 'Já existe entrada às 08:40', NULL);

-- relogio da unidade: a importacao roda com a chave de servico
SET LOCAL session_replication_role=replica;
INSERT INTO public.ponto_rep_dispositivos(id,empresa_id,nome,unidade,token_hash,token_prefixo) VALUES ('00000000-0000-4000-8000-0000000000aa','00000000-0000-4000-8000-0000000000a1','R','U',repeat('a',64),'aaaaaaaa');
INSERT INTO public.ponto_rep_funcionarios(empresa_id,dispositivo_id,codigo,colaborador_id,vinculo_metodo) VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000aa',7,'00000000-0000-4000-8000-0000000000c9','cpf');
INSERT INTO public.ponto_rep_dias(id,empresa_id,dispositivo_id,funcionario_codigo,data,marcacoes,hash_conteudo) VALUES ('00000000-0000-4000-8000-0000000000ab','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000aa',7,'2026-12-18','[{"pos":"E1","hora":"08:02"},{"pos":"S1","hora":"12:00"},{"pos":"S2","hora":"17:01"}]','h');
SET LOCAL session_replication_role=origin;
SELECT set_config('request.jwt.claims','{"role":"service_role"}',true) IS NOT NULL; SET LOCAL ROLE service_role;
SELECT 'ok: relogio: importacao grava '||n||' batidas' FROM (SELECT public.ponto_rep_converter_dia('00000000-0000-4000-8000-0000000000ab') n) x WHERE n=3;
INSERT INTO public.batidas_ponto(colaborador_id,empresa_id,data,hora,ordem,tipo,origem) VALUES ('00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000a1','2026-12-18','08:00',1,'entrada','offline');
RESET ROLE; SELECT set_config('request.jwt.claims','',true) IS NOT NULL;
SELECT pg_temp.confere('relogio: importou e o resumo respeita a posicao do relogio', (SELECT count(*)=3 FROM public.batidas_ponto WHERE data='2026-12-18' AND origem='relogio') AND (SELECT total_batidas=3 AND entrada_1='08:02' AND saida_1='12:00' AND entrada_2 IS NULL AND saida_2='17:01' FROM public.registros_ponto WHERE data='2026-12-18' AND colaborador_id='00000000-0000-4000-8000-0000000000c9'), pg_temp.dia('c9','2026-12-18'));
SELECT pg_temp.confere('relogio: batida dele so se corrige no proprio relogio', pg_temp.corrige('2','c9','2026-12-18','08:02','08:00',NULL,'motivo') ~ 'AtecSoft', NULL);
-- dia com correcao no meio: relogio 08:00 e 13:00, o RH lanca 12:00 e 17:00, e so depois o relogio manda a ultima e confirma 17:00
CREATE FUNCTION pg_temp.relogio(d date, m jsonb) RETURNS text LANGUAGE plpgsql AS $$ DECLARE v uuid; n text; BEGIN
  SET LOCAL session_replication_role=replica;
  INSERT INTO public.ponto_rep_dias(empresa_id,dispositivo_id,funcionario_codigo,data,marcacoes,hash_conteudo) VALUES ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000aa',7,d,m,md5(m::text))
    ON CONFLICT (dispositivo_id,funcionario_codigo,data) DO UPDATE SET marcacoes=EXCLUDED.marcacoes RETURNING id INTO v;
  SET LOCAL session_replication_role=origin; PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true); SET LOCAL ROLE service_role;
  n := public.ponto_rep_converter_dia(v); RESET ROLE; PERFORM set_config('request.jwt.claims','',true); RETURN n;
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
SELECT pg_temp.confere('relogio: dia pela metade', r='2', r) FROM (SELECT pg_temp.relogio('2026-12-11','[{"pos":"E1","hora":"08:00"},{"pos":"E2","hora":"13:00"}]') r) t;
SELECT pg_temp.tenta('2', replace(pg_temp.bate('c9',h,'saida','faltou'),'2026-12-15','2026-12-11')) IS NOT NULL FROM unnest(ARRAY['12:00','18:00']) h;
SELECT pg_temp.confere('relogio: a batida que chega depois da correcao entra', r='1', r) FROM (SELECT pg_temp.relogio('2026-12-11','[{"pos":"E1","hora":"08:00"},{"pos":"E2","hora":"13:00"},{"pos":"S2","hora":"17:00"}]') r) t;
SELECT pg_temp.confere('relogio: confirmar o horario ja lancado nao derruba o dia', r='1', r) FROM (SELECT pg_temp.relogio('2026-12-11','[{"pos":"E1","hora":"08:00"},{"pos":"E2","hora":"13:00"},{"pos":"S2","hora":"17:00"},{"pos":"E3","hora":"17:30"},{"pos":"S3","hora":"18:00"}]') r) t;
SELECT pg_temp.confere('relogio: resumo do dia misto pela hora', pg_temp.dia('c9','2026-12-11')='6: 08:00:00-12:00:00 13:00:00-17:00:00 17:30:00-18:00:00', pg_temp.dia('c9','2026-12-11'));
SELECT pg_temp.confere('sem internet: a chave de servico continua gravando', count(*)=1, count(*)::text) FROM public.batidas_ponto WHERE origem='offline';
SET LOCAL session_replication_role=replica; DELETE FROM public.ponto_rep_funcionarios WHERE codigo=7; SET LOCAL session_replication_role=origin;

INSERT INTO public.periodos_ponto(competencia,data_inicio,data_fim,status) VALUES ('2026-12','2026-12-01','2026-12-20','fechado');
SELECT pg_temp.confere('ajuste: periodo fechado nao aceita, e o pedido continua pendente', r LIKE 'Período de ponto fechado%' AND pg_temp.batidas_de('a4')=0 AND (SELECT status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a4'), r) FROM (SELECT pg_temp.decide('2','a4','aprovada') r) t;
SELECT pg_temp.confere('ponto: periodo fechado nao aceita batida nem do RH', r LIKE 'Período de ponto fechado%', r) FROM (SELECT pg_temp.tenta('2', pg_temp.bate('c4','19:00','saida','atrasada')) r) t;
SELECT pg_temp.confere('ponto: periodo fechado nao aceita correcao', pg_temp.corrige('2','c9','2026-12-16','12:00','12:10',NULL,'motivo') ~* 'per.odo de ponto fechado', NULL);
CREATE FUNCTION pg_temp.servico(cmd text) RETURNS text LANGUAGE plpgsql AS $$ BEGIN PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true); SET LOCAL ROLE service_role; EXECUTE cmd; RESET ROLE; RETURN 'feito'; EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
SELECT pg_temp.confere('ponto: periodo fechado nao aceita batida atrasada do aparelho', r LIKE 'Período de ponto fechado%', r) FROM (SELECT pg_temp.servico('INSERT INTO public.batidas_ponto(colaborador_id,empresa_id,data,hora,ordem,tipo,origem) VALUES (''00000000-0000-4000-8000-0000000000c4'',''00000000-0000-4000-8000-0000000000a1'',''2026-12-19'',''08:00'',1,''entrada'',''offline'')') r) t;

-- ficha de EPI: a empresa le, o RH inclui e atualiza, ninguem exclui
SET LOCAL session_replication_role=replica;
INSERT INTO public.epis_fichas(id,empresa_id,colaborador_id,responsavel_nome) VALUES ('00000000-0000-4000-8000-0000000000ec','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000c9','RH');
INSERT INTO public.epis_fichas_itens(id,ficha_id,descricao) VALUES ('00000000-0000-4000-8000-0000000000ed','00000000-0000-4000-8000-0000000000ec','Luva');
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('EPI: usuario '||n||' nao exclui item', r LIKE 'permission denied%', r) FROM (SELECT n, pg_temp.tenta(n,'DELETE FROM public.epis_fichas_itens') r FROM unnest(ARRAY['4','3','2','1']) n) t;
SELECT pg_temp.confere('EPI: '||t, r ~ e, r) FROM (VALUES ('comum nao inclui item','4','row-level'),('gestor nao inclui item','3','row-level'),('RH de outra empresa nao inclui item','5','row-level'),('RH inclui item','2','^feito$')) x(t,n,e), LATERAL (SELECT pg_temp.tenta(n,'INSERT INTO public.epis_fichas_itens(ficha_id,descricao) VALUES (''00000000-0000-4000-8000-0000000000ec'',''Capacete'')') r) y;
SELECT pg_temp.tenta('4','UPDATE public.epis_fichas_itens SET descricao=''trocada''') IS NOT NULL;
SELECT pg_temp.confere('EPI: RH registra a devolucao', pg_temp.tenta('2','UPDATE public.epis_fichas_itens SET status_item=''devolvido'', data_devolucao=current_date WHERE id=''00000000-0000-4000-8000-0000000000ed''')='feito', NULL);
SELECT pg_temp.confere('EPI: o item guarda a descricao e a devolucao', descricao='Luva' AND status_item='devolvido', descricao||' '||status_item) FROM public.epis_fichas_itens WHERE id='00000000-0000-4000-8000-0000000000ed';

-- avisos agendados de contrato
SET LOCAL session_replication_role=replica;
INSERT INTO public.contrato_templates(id,empresa_id,nome,tipo_contrato,corpo_html) VALUES ('00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-0000000000a1','Experiencia','clt_experiencia','x');
INSERT INTO public.contratos_gerados(id,empresa_id,template_id,template_versao,colaborador_id,status,data_inicio,data_fim) VALUES ('00000000-0000-4000-8000-0000000000b2','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1',1,'00000000-0000-4000-8000-0000000000c4','enviado',current_date-40,current_date+3);
INSERT INTO public.contrato_assinatura_tokens(id,contrato_id,empresa_id,token_hash,expira_em,created_at) VALUES
 ('00000000-0000-4000-8000-0000000000b4','00000000-0000-4000-8000-0000000000b2','00000000-0000-4000-8000-0000000000a1','h1',now()+interval '10 days',now()-interval '3 days'),
 ('00000000-0000-4000-8000-0000000000b5','00000000-0000-4000-8000-0000000000b2','00000000-0000-4000-8000-0000000000a1','h2',now()+interval '2 days',now()-interval '1 hour');
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('contrato: aviso de vencimento, uma vez', public.contratos_alertar_vencimentos()=1 AND public.contratos_alertar_vencimentos()=0, NULL);
SELECT pg_temp.confere('contrato: lembrete de assinatura, uma vez', public.contratos_enviar_lembretes_assinatura()=1 AND public.contratos_enviar_lembretes_assinatura()=0, NULL);
SELECT pg_temp.confere('contrato: lembrete do link que vai expirar', (SELECT processados=1 AND notificados=1 FROM public.contrato_lembretes_pendentes()) AND (SELECT processados=0 FROM public.contrato_lembretes_pendentes()), NULL);
SELECT pg_temp.confere('contrato: cada aviso leva ao contrato e nao se repete por pessoa', count(*)=5 AND count(DISTINCT (user_id,tipo))=5 AND bool_and(entidade_id='00000000-0000-4000-8000-0000000000b2'), count(*)::text) FROM public.notificacoes WHERE entidade_tipo='contrato_gerado';
SELECT pg_temp.confere('contrato: lembrete na trilha do link', count(*)=1, count(*)::text) FROM public.contrato_token_eventos WHERE evento='lembrete_enviado' AND token_id='00000000-0000-4000-8000-0000000000b5';

-- alertas do sistema
-- so avisa quando as tentativas acabam; antes disso a tarefa volta para a fila
INSERT INTO public.fila_processamento(id,tipo_tarefa,max_tentativas) VALUES ('00000000-0000-4000-8000-0000000000fa','tarefa_x',1);
UPDATE public.fila_processamento SET status='failed', erro_log='Timeout ao chamar' WHERE id='00000000-0000-4000-8000-0000000000fa';
SELECT pg_temp.confere('alerta: tarefa que estourou o tempo', count(*)=1, count(*)::text) FROM public.security_alerts WHERE type='timeout_fila' AND details->>'task_type'='tarefa_x';
CREATE TEMP TABLE tentativa(ip_address text); CREATE TRIGGER t AFTER INSERT ON tentativa FOR EACH ROW EXECUTE FUNCTION public.record_failed_login();
INSERT INTO tentativa VALUES ('203.0.113.9'),('203.0.113.9');
SELECT pg_temp.confere('login: tentativas do mesmo endereco somam', failed_attempts=2, failed_attempts::text) FROM public.login_rate_limits WHERE identifier='203.0.113.9' AND identifier_type='ip';

-- diretorio para o Promo Gifts
SELECT set_config('request.jwt.claims','',true) IS NULL;
UPDATE public.colaboradores SET nome_social='Nome Social', supervisor_id='00000000-0000-4000-8000-0000000000c3', email='comum@pessoal.invalid', email_corporativo='comum@promobrindes.com.br' WHERE id='00000000-0000-4000-8000-0000000000c4';
UPDATE public.colaboradores SET status='desligado', data_desligamento=current_date WHERE id='00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('diretorio: '||n||' nao le', r LIKE 'permission denied%', r) FROM (SELECT n, pg_temp.tenta(n,'SELECT * FROM public.promo_colaboradores_publicos()') r FROM unnest(ARRAY['4','3','2','1']) n) t;
SET LOCAL ROLE service_role;
SELECT CASE WHEN count(*)=2 AND bool_or(nome='Nome Social' AND gestor_nome='Gestor Ficticio' AND email='comum@promobrindes.com.br' AND status='ativo') AND bool_and(email IS NULL OR email LIKE '%@promobrindes.com.br') THEN 'ok: diretorio: servico le quem trabalha, com nome social, gestor e so e-mail da empresa' ELSE 'FALHOU: diretorio' END FROM public.promo_colaboradores_publicos() WHERE nome<>'RH Ficticio';
RESET ROLE;
