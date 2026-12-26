-- Sidecar da 20261226230000. Contrato: toda linha não vazia é 'ok' ou 'FALHOU: <motivo>'.
-- 1) Toda tabela de negócio está coberta.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: sem trilha de exclusão: ' || string_agg(c.relname, ', ') END
  FROM pg_class c
 WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
   AND c.relname NOT IN ('rate_limits','ciencia_rate_limits','login_rate_limits','idempotency_keys',
     'govbr_auth_state','webauthn_challenges','colaboradores_pin_origem','query_telemetry',
     'metricas_processamento','registros_excluidos')
   AND (SELECT count(*) FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgenabled <> 'D'
         AND g.tgname IN ('zz_exclusao_logica','zz_exclusao_logica_inicio','zz_exclusao_logica_uma_por_vez','zz_exclusao_logica_sem_truncate')) <> 4;
-- 2) A trilha não é acessível pela API e as funções estão com a permissão certa.
SELECT CASE
  WHEN NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.registros_excluidos'::regclass) THEN 'FALHOU: RLS desligada'
  WHEN has_table_privilege('authenticated', 'public.registros_excluidos', 'SELECT,INSERT,UPDATE,DELETE')
    OR has_table_privilege('anon', 'public.registros_excluidos', 'SELECT,INSERT,UPDATE,DELETE') THEN 'FALHOU: trilha acessível pela API'
  WHEN has_table_privilege('service_role', 'public.registros_excluidos', 'INSERT,UPDATE,DELETE,TRUNCATE') THEN 'FALHOU: service_role altera a trilha'
  WHEN has_function_privilege('anon', 'public.listar_registros_excluidos(uuid,text,bigint,integer)', 'EXECUTE')
    OR has_function_privilege('anon', 'public.restaurar_registro_excluido(bigint)', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.aplicar_trilha_exclusao()', 'EXECUTE') THEN 'FALHOU: função exposta'
  WHEN NOT has_function_privilege('authenticated', 'public.restaurar_registro_excluido(bigint)', 'EXECUTE') THEN 'FALHOU: tela sem acesso à restauração'
  ELSE 'ok' END;
-- 3) Usuário não apaga arquivo do cofre.
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FALHOU: política de exclusão de arquivo: ' || string_agg(policyname, ', ') END
  FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND cmd = 'DELETE'
   AND policyname NOT IN ('pol_avatars_delete_owner', 'training_images_delete_admin');
