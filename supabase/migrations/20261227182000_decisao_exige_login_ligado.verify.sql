-- Sidecar de verificacao da 20261227182000_decisao_exige_login_ligado.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN prosrc LIKE '%eu.user_id = auth.uid()%' AND prosrc NOT LIKE '%email%' AND prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: regra de quem decide' END
  FROM pg_proc WHERE oid = 'public.pode_decidir_ajuste_ponto(uuid,uuid)'::regprocedure;

SELECT CASE WHEN count(*) = 3 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: gatilhos da decisao' END
  FROM pg_trigger WHERE (tgrelid, tgname) IN (('public.despesas'::regclass, 'trg_despesa_decisao_protegida'),
    ('public.solicitacoes_hora_extra'::regclass, 'trg_hora_extra_decisao_protegida'), ('public.banco_horas'::regclass, 'trg_banco_horas_pessoa_da_empresa'));

SELECT CASE WHEN count(*) = 1 AND bool_and(tgenabled = 'O') THEN 'ok' ELSE 'FALHOU: gatilho da ligacao do proprio login' END
  FROM pg_trigger WHERE tgrelid = 'public.colaboradores'::regclass AND tgname = 'trg_colaborador_login_proprio_protegido';

SELECT CASE WHEN prosrc LIKE '%audit_log%' AND prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE') THEN 'ok' ELSE 'FALHOU: ligacao pelo e-mail' END
  FROM pg_proc WHERE oid = 'public.vincular_colaborador_ao_usuario()'::regprocedure;

SELECT CASE WHEN prosrc LIKE '%sou_o_colaborador%' AND prosecdef AND NOT has_function_privilege('anon', oid, 'EXECUTE') AND has_function_privilege('authenticated', oid, 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: cancelar a propria despesa' END
  FROM pg_proc WHERE oid = 'public.cancelar_despesa_propria(uuid)'::regprocedure;
