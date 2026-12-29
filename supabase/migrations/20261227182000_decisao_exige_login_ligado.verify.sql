-- Sidecar de verificacao da 20261227182000_decisao_exige_login_ligado.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN prosrc LIKE '%eu.user_id = auth.uid()%' AND prosrc LIKE '%NOT public.sou_esta_pessoa(%' AND prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: regra de quem decide' END
  FROM pg_proc WHERE oid = 'public.pode_decidir_ajuste_ponto(uuid,uuid)'::regprocedure;

SELECT CASE WHEN count(*) = 3 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: gatilhos da decisao' END
  FROM pg_trigger WHERE (tgrelid, tgname) IN (('public.despesas'::regclass, 'trg_despesa_decisao_protegida'),
    ('public.solicitacoes_hora_extra'::regclass, 'trg_hora_extra_decisao_protegida'), ('public.banco_horas'::regclass, 'trg_banco_horas_pessoa_da_empresa'));

SELECT CASE WHEN count(*) = 1 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: gatilho da ligacao da conta' END
  FROM pg_trigger WHERE tgrelid = 'public.colaboradores'::regclass AND tgname = 'trg_colaborador_vinculo_protegido';

SELECT CASE WHEN prosrc LIKE '%audit_log%' AND prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE') THEN 'ok' ELSE 'FALHOU: ligacao pelo e-mail' END
  FROM pg_proc WHERE oid = 'public.vincular_colaborador_ao_usuario()'::regprocedure;

SELECT CASE WHEN prosrc LIKE '%sou_o_colaborador%' AND prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE') AND has_function_privilege('authenticated', oid, 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: cancelar a propria despesa' END
  FROM pg_proc WHERE oid = 'public.cancelar_despesa_propria(uuid)'::regprocedure;

SELECT CASE WHEN count(*) = 2 AND bool_and(prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE')) THEN 'ok' ELSE 'FALHOU: reconhecer a propria pessoa' END
  FROM pg_proc WHERE oid IN ('public.sou_esta_pessoa(uuid)'::regprocedure, 'public.identidade_e_minha(uuid,text,text[])'::regprocedure);

SELECT CASE WHEN count(*) = 6 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: aprovacao que vale o aprovado, ou a trilha dela' END
  FROM pg_trigger WHERE (tgrelid, tgname) IN (('public.registros_ponto'::regclass, 'trg_zz_ponto_aprovacao_vale_o_aprovado'), ('public.ajustes_ponto'::regclass, 'trg_zz_ponto_aprovacao_vale_o_aprovado'),
    ('public.solicitacoes_hora_extra'::regclass, 'audit_solicitacoes_hora_extra'), ('public.despesas'::regclass, 'audit_despesas'), ('public.banco_horas'::regclass, 'audit_banco_horas'),
    ('public.ajustes_ponto'::regclass, 'audit_ajustes_ponto'));

SELECT CASE WHEN count(*) = 2 AND bool_and(prosrc LIKE '%não aprova. Decide outra pessoa%') THEN 'ok' ELSE 'FALHOU: quem lanca nao aprova' END
  FROM pg_proc WHERE oid IN ('public.fn_despesa_decisao_protegida()'::regprocedure, 'public.fn_hora_extra_decisao_protegida()'::regprocedure);

SELECT CASE WHEN prosrc LIKE '%current_user_id := public.quem_pediu();%' THEN 'ok' ELSE 'FALHOU: autor na trilha' END
  FROM pg_proc WHERE oid = 'public.log_audit_change()'::regprocedure;

SELECT CASE WHEN NOT has_table_privilege('authenticated', 'public.audit_log', 'INSERT') AND NOT has_any_column_privilege('authenticated', 'public.audit_log', 'INSERT')
             AND NOT has_table_privilege('anon', 'public.audit_log', 'INSERT') AND has_table_privilege('service_role', 'public.audit_log', 'INSERT')
            THEN 'ok' ELSE 'FALHOU: a trilha aceita linha de conta logada' END;

SELECT CASE WHEN prosrc LIKE '%não volta atrás%' THEN 'ok' ELSE 'FALHOU: despesa paga volta a esperar' END
  FROM pg_proc WHERE oid = 'public.fn_despesa_decisao_protegida()'::regprocedure;
