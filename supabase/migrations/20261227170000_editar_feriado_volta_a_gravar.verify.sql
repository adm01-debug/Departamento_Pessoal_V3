-- audit-migration-style: ephemeral-test
-- Sidecar de verificacao da 20261227170000_editar_feriado_volta_a_gravar.

SELECT CASE WHEN pg_get_functiondef('public.feriados_publicar_evento()'::regprocedure) !~ ':alterado:' THEN 'FALHOU: alterar feriado sai sem chave' ELSE 'ok' END;

SELECT CASE WHEN count(*) <> 1 THEN 'FALHOU: feriados sem o gatilho de aviso' ELSE 'ok' END
  FROM pg_trigger WHERE tgrelid = 'public.feriados'::regclass AND tgfoid = 'public.feriados_publicar_evento()'::regprocedure AND NOT tgisinternal;
