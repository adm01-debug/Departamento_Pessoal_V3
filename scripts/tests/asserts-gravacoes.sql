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

-- rubricas para a folha
SET LOCAL session_replication_role=replica;
INSERT INTO public.rubricas_folha(id,codigo,descricao,tipo) VALUES ('00000000-0000-4000-8000-0000000000f1','1050','Ferias','provento'),('00000000-0000-4000-8000-0000000000f2','1051','Terco','provento');
SET LOCAL session_replication_role=origin;
SELECT pg_temp.confere('rubricas: '||papel, r LIKE e, r) FROM (VALUES ('3','gestor nao gera','Sem permiss%'),('2','RH gera','feito'),('2','gerar de novo nao duplica','feito')) x(n,papel,e), LATERAL (SELECT pg_temp.tenta(n,format('SELECT public.gerar_rubricas_ferias(%L)',(SELECT ferias_id FROM public.ferias_programacao WHERE id='00000000-0000-4000-8000-0000000000e1'))) r) y;
SELECT pg_temp.confere('rubricas: competencia, dias e valores certos', count(*)=2 AND bool_and(competencia='2027-04' AND referencia=30) AND sum(e.valor)=(SELECT valor_total FROM public.ferias WHERE id=min(e.origem_ferias_id::text)::uuid), count(*)::text) FROM public.eventos_variaveis e;

-- comunicado das ferias coletivas
SELECT pg_temp.confere('comunicado: gestor nao gera', r LIKE 'Apenas RH%', r) FROM (SELECT pg_temp.tenta('3','SELECT public.registrar_comunicado_ferias_coletivas(''00000000-0000-4000-8000-0000000000fc'',''a'',''b'',''c'',''d'',''Sindicato'')') r) t;
SELECT pg_temp.confere('comunicado: RH gera', r='feito', r) FROM (SELECT pg_temp.tenta('2','SELECT public.registrar_comunicado_ferias_coletivas(''00000000-0000-4000-8000-0000000000fc'',''a'',''b'',''c'',''d'',''Sindicato'')') r) t;
SELECT pg_temp.confere('comunicado: gravado e com trilha', (SELECT comunicado_gerado_por='00000000-0000-4000-8000-000000000002' FROM public.ferias_coletivas WHERE id='00000000-0000-4000-8000-0000000000fc') AND pg_temp.trilha('comunicado_gerado','2')=1, NULL);

-- bater ponto pela tela
CREATE FUNCTION pg_temp.bate(pessoa text, h text, t text) RETURNS text LANGUAGE sql AS $$
  SELECT format('SELECT public.registrar_batida_ponto(%L,''00000000-0000-4000-8000-0000000000a1'',''2026-12-15'',%L,%L,p_hash_integridade=>''do-aparelho'',p_metadata=>''{"app":"x"}'')',('00000000-0000-4000-8000-0000000000'||pessoa),h,t) $$;
SELECT pg_temp.confere('ponto: '||papel||CASE WHEN pode THEN ' registra' ELSE ' nao registra' END, (r='feito')=pode AND r !~ 'null value|does not exist', r)
  FROM (SELECT papel, pode, pg_temp.tenta(n, pg_temp.bate(pessoa,h,t)) r
          FROM (VALUES ('2','RH, a de qualquer um, com data e hora','c9','08:01','entrada',true),('2','RH, outra do dia','c9','12:00','saida',true),('1','admin','c9','13:00','entrada',true),('2','RH, a do comum','c4','08:00','entrada',true),
                       ('4','comum, a propria','c4','03:33','entrada',true),('4','comum, a do colega','c9','03:33','entrada',false),('3','gestor, a da equipe','c9','03:33','entrada',true),('5','RH de outra empresa','c9','14:00','saida',false)) x(n,papel,pessoa,h,t,pode)) z;
SELECT pg_temp.confere('ponto: fora do RH vale a hora do servidor, nao a do navegador', count(*)=2 AND bool_and(data=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND hora=date_trunc('minute', now() AT TIME ZONE 'America/Sao_Paulo')::time), count(*)::text)
  FROM public.batidas_ponto WHERE data<>'2026-12-15' AND colaborador_id IN ('00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000c9') AND origem='web';
SELECT pg_temp.confere('ponto: ordem, selo do banco e hash do aparelho guardado', count(*)=3 AND array_agg(ordem ORDER BY hora)=ARRAY[1,2,3] AND bool_and(length(hash_integridade)=64 AND hash_integridade<>'do-aparelho' AND device_metadata @> '{"app":"x","device_hash":"do-aparelho"}'), count(*)::text)
  FROM public.batidas_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9' AND data='2026-12-15';
SELECT pg_temp.confere('ponto: consolidado do dia', (SELECT total_batidas=3 AND entrada_1='08:01' AND saida_1='12:00' AND entrada_2='13:00' FROM public.registros_ponto WHERE colaborador_id='00000000-0000-4000-8000-0000000000c9' AND data='2026-12-15'), NULL);
SELECT pg_temp.confere('ponto: mesma batida duas vezes e recusada', r ~ 'duplicate key', r) FROM (SELECT pg_temp.tenta('2', pg_temp.bate('c4','08:00','entrada')) r) t;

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
SELECT pg_temp.confere('medida: afastamento e desligamento criados, sem erro de integracao', count(*) FILTER (WHERE tipo_integracao IN ('afastamento','desligamento') AND status='aplicado')=2 AND count(*) FILTER (WHERE status='erro')=0, string_agg(tipo_integracao||' '||status||' '||coalesce(detalhes->>'erro',''),'; ')) FROM public.medidas_disciplinares_integracao;

-- pedido de ajuste de ponto: criar, decidir e virar batida na mesma transacao
SET LOCAL session_replication_role=replica;
INSERT INTO public.profiles(id,user_id) VALUES ('00000000-0000-4000-8000-000000000093','00000000-0000-4000-8000-000000000003');
SET LOCAL session_replication_role=origin;
CREATE FUNCTION pg_temp.pede(n text, pedido text, pessoa text, h text, tipo text, situacao text DEFAULT 'pendente') RETURNS text LANGUAGE sql AS $$
  SELECT pg_temp.tenta(n, format('INSERT INTO public.solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_sugerida,tipo_ponto,motivo,status) VALUES (%L,%L,''00000000-0000-4000-8000-0000000000a1'',''2026-12-15'',%L,%L,''esqueci'',%L)','00000000-0000-4000-8000-0000000000'||pedido,'00000000-0000-4000-8000-0000000000'||pessoa,h,tipo,situacao)) $$;
CREATE FUNCTION pg_temp.decide(n text, pedido text, situacao text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE k int; r text; BEGIN PERFORM pg_temp.eu(n); SET LOCAL ROLE authenticated;
  UPDATE public.solicitacoes_ajuste_ponto s SET status=situacao WHERE s.id=('00000000-0000-4000-8000-0000000000'||pedido)::uuid; GET DIAGNOSTICS k=ROW_COUNT; RESET ROLE; RETURN k||' linha';
EXCEPTION WHEN OTHERS THEN RESET ROLE; RETURN SQLERRM; END $$;
CREATE FUNCTION pg_temp.batidas_de(pedido text) RETURNS bigint LANGUAGE sql AS $$ SELECT count(*) FROM public.batidas_ponto WHERE device_metadata->>'solicitacao_ajuste_id'='00000000-0000-4000-8000-0000000000'||pedido $$;
SELECT pg_temp.confere('ajuste: a pessoa pede o proprio', r='feito', r) FROM (SELECT pg_temp.pede('4','a7','c4','12:05','saida') r) t;
SELECT pg_temp.confere('ajuste: a pessoa nao pede pelo colega', r LIKE '%row-level security%', r) FROM (SELECT pg_temp.pede('4','a9','c9','12:05','saida') r) t;
SELECT pg_temp.confere('ajuste: o pedido nao nasce aprovado', r LIKE '%row-level security%', r) FROM (SELECT pg_temp.pede('4','a9','c4','12:06','saida','aprovada') r) t;
SELECT pg_temp.confere('ajuste: a pessoa nao aprova o proprio', r LIKE '%row-level security%' AND pg_temp.batidas_de('a7')=0, r) FROM (SELECT pg_temp.decide('4','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: pendente nao vira batida', r LIKE 'Apenas solicita%', r) FROM (SELECT pg_temp.tenta('2','SELECT public.processar_ajuste_aprovado(''00000000-0000-4000-8000-0000000000a7'')') r) t;
SELECT pg_temp.confere('ajuste: RH de outra empresa nao decide', r='0 linha', r) FROM (SELECT pg_temp.decide('5','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: gestor aprova e a batida nasce junto', r='1 linha', r) FROM (SELECT pg_temp.decide('3','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: batida com quem aprovou, selo e o dia como estava', count(*)=1 AND bool_and(origem='ajuste_manual' AND ordem=2 AND ajustado AND right(ajustado_por,1)='3' AND motivo_ajuste='esqueci' AND length(hash_integridade)=64 AND device_metadata->'batidas_antes'='["08:00 entrada"]'), count(*)::text)
  FROM public.batidas_ponto WHERE device_metadata->>'solicitacao_ajuste_id'='00000000-0000-4000-8000-0000000000a7';
SELECT pg_temp.confere('ajuste: o pedido guarda quem e quando, e a trilha a mudanca', (SELECT right(aprovado_por::text,2)='93' AND right(analisado_por::text,1)='3' AND data_analise IS NOT NULL FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a7')
  AND EXISTS (SELECT 1 FROM public.audit_log WHERE tabela='solicitacoes_ajuste_ponto' AND registro_id::text='00000000-0000-4000-8000-0000000000a7' AND dados_anteriores->>'status'='pendente' AND dados_novos->>'status'='aprovada' AND right(user_id::text,1)='3'), NULL);
SELECT pg_temp.confere('ajuste: aprovar duas vezes nao cria outra batida', pg_temp.batidas_de('a7')=1, r) FROM (SELECT pg_temp.decide('3','a7','aprovada') r) t;
SELECT pg_temp.confere('ajuste: a tela chamar de novo nao duplica nem falha', r='feito' AND pg_temp.batidas_de('a7')=1, r) FROM (SELECT pg_temp.tenta('3','SELECT public.processar_ajuste_aprovado(''00000000-0000-4000-8000-0000000000a7'')') r) t;
SELECT pg_temp.confere('ajuste: gestor pede o proprio, mas nao decide', p='feito' AND r ~ 'row-level security' AND pg_temp.batidas_de('a8')=0, p||' / '||r) FROM (SELECT pg_temp.pede('3','a8','c3','08:10','entrada') p) x, LATERAL (SELECT pg_temp.decide('3','a8','rejeitada') r WHERE p IS NOT NULL) t;
SELECT pg_temp.confere('ajuste: RH decide o do gestor', r='1 linha' AND pg_temp.batidas_de('a8')=1, r) FROM (SELECT pg_temp.decide('2','a8','aprovada') r) t;
SELECT pg_temp.pede('4','a5','c4','12:05','saida') IS NOT NULL;
SELECT pg_temp.confere('ajuste: batida repetida desfaz a aprovacao', r ~ 'duplicate key' AND (SELECT status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a5'), r) FROM (SELECT pg_temp.decide('2','a5','aprovada') r) t;
SELECT pg_temp.confere('ajuste: a pessoa cancela o proprio pendente', r='1 linha', r) FROM (SELECT pg_temp.decide('4','a5','cancelada') r) t;

-- tentativas de burlar
SELECT pg_temp.pede('4','a4','c4','17:00','saida') IS NOT NULL;
SELECT pg_temp.confere('ajuste: '||t, r ~ e AND pg_temp.batidas_de('a4')=0, r) FROM (VALUES
  ('gestor nao troca a pessoa do pedido pela dele','UPDATE public.solicitacoes_ajuste_ponto SET colaborador_id=''00000000-0000-4000-8000-0000000000c3'', status=''aprovada'' WHERE id=''00000000-0000-4000-8000-0000000000a4''','row-level|nao muda de pessoa'),
  ('gestor nao muda a hora pedida ao aprovar','UPDATE public.solicitacoes_ajuste_ponto SET hora_sugerida=''06:00'', status=''aprovada'' WHERE id=''00000000-0000-4000-8000-0000000000a4''','So a pessoa muda')) x(t,c,e), LATERAL (SELECT pg_temp.tenta('3',c) r) y;
UPDATE public.colaboradores SET user_id=NULL, email='gestor@teste.invalid' WHERE id='00000000-0000-4000-8000-0000000000c3';
INSERT INTO public.solicitacoes_ajuste_ponto(id,colaborador_id,empresa_id,data_ponto,hora_sugerida,tipo_ponto,motivo,status) VALUES ('00000000-0000-4000-8000-0000000000a3','00000000-0000-4000-8000-0000000000c3','00000000-0000-4000-8000-0000000000a1','2026-12-15','18:00','saida','x','pendente');
SELECT pg_temp.confere('ajuste: gestor sem cadastro ligado ao login tambem nao decide o proprio', r='0 linha', r) FROM (SELECT pg_temp.decide('3','a3','aprovada') r) t;
UPDATE public.colaboradores SET user_id='00000000-0000-4000-8000-000000000003' WHERE id='00000000-0000-4000-8000-0000000000c3';
SELECT pg_temp.confere('ajuste: a pessoa nao se carimba como aprovada', r='feito' AND (SELECT aprovado_por IS NULL AND status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a4'), r) FROM (SELECT pg_temp.tenta('4','UPDATE public.solicitacoes_ajuste_ponto SET aprovado_por=auth.uid(), hora_sugerida=''17:05'' WHERE id=''00000000-0000-4000-8000-0000000000a4''') r) t;
INSERT INTO public.periodos_ponto(competencia,data_inicio,data_fim,status) VALUES ('2026-12','2026-12-01','2026-12-20','fechado');
SELECT pg_temp.confere('ajuste: periodo fechado nao aceita, e o pedido continua pendente', r LIKE 'Período de ponto fechado%' AND pg_temp.batidas_de('a4')=0 AND (SELECT status='pendente' FROM public.solicitacoes_ajuste_ponto WHERE id='00000000-0000-4000-8000-0000000000a4'), r) FROM (SELECT pg_temp.decide('2','a4','aprovada') r) t;
SELECT pg_temp.confere('ponto: periodo fechado nao aceita batida nem do RH', r LIKE 'Período de ponto fechado%', r) FROM (SELECT pg_temp.tenta('2', pg_temp.bate('c4','19:00','saida')) r) t;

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
UPDATE public.colaboradores SET nome_social='Nome Social', supervisor_id='00000000-0000-4000-8000-0000000000c3', email='comum@teste.invalid' WHERE id='00000000-0000-4000-8000-0000000000c4';
UPDATE public.colaboradores SET status='desligado', data_desligamento=current_date WHERE id='00000000-0000-4000-8000-0000000000c9';
SELECT pg_temp.confere('diretorio: '||n||' nao le', r LIKE 'permission denied%', r) FROM (SELECT n, pg_temp.tenta(n,'SELECT * FROM public.promo_colaboradores_publicos()') r FROM unnest(ARRAY['4','3','2','1']) n) t;
SET LOCAL ROLE service_role;
SELECT CASE WHEN count(*)=2 AND bool_or(nome='Nome Social' AND gestor_nome='Gestor Ficticio' AND email='comum@teste.invalid' AND status='ativo') THEN 'ok: diretorio: servico le quem trabalha, com nome social e gestor' ELSE 'FALHOU: diretorio' END FROM public.promo_colaboradores_publicos();
RESET ROLE;
