-- Sidecar de verificacao da 20261229121000_gestor_decide_ferias_da_equipe.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
SELECT CASE WHEN count(*) = 3 AND bool_and(prosecdef)
             AND bool_and(has_function_privilege('authenticated', oid, 'EXECUTE')) AND NOT bool_or(has_function_privilege('anon', oid, 'EXECUTE'))
            THEN 'ok' ELSE 'FALHOU: funcoes da decisao do gestor' END
  FROM pg_proc WHERE pronamespace = 'public'::regnamespace AND proname IN ('sou_gestor_direto', 'ferias_para_o_gestor_decidir', 'decidir_ferias_da_equipe');

SELECT CASE WHEN pg_get_function_result('public.ferias_para_o_gestor_decidir()'::regprocedure)
              = 'TABLE(ferias_id uuid, nome_completo text, data_inicio date, data_fim date, dias integer, saldo_basta boolean)'
            THEN 'ok' ELSE 'FALHOU: a lista do gestor mostra coluna a mais ou a menos' END;

SELECT CASE WHEN pg_get_triggerdef(oid) LIKE '%WHEN ((CURRENT_USER = ''authenticated''::name))%' THEN 'ok' ELSE 'FALHOU: historico do RH' END
  FROM pg_trigger WHERE tgrelid = 'public.ferias'::regclass AND tgname = 'ferias_registrar_decisao_do_rh';

SELECT CASE WHEN NOT has_function_privilege('authenticated', 'public.ferias_registrar_decisao_do_rh()', 'EXECUTE') THEN 'ok' ELSE 'FALHOU: gatilho chamavel' END;

SELECT CASE WHEN count(*) = 1 AND bool_and(permissive = 'RESTRICTIVE' AND qual LIKE '%aprovador_id = auth.uid()%' AND qual LIKE '%pode_gerir_rh%') THEN 'ok' ELSE 'FALHOU: leitura do historico das ferias' END
  FROM pg_policies WHERE schemaname = 'public' AND tablename = 'ferias_aprovacoes_log' AND policyname = 'ferias_que_a_pessoa_le';
