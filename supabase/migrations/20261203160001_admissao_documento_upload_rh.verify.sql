-- ok somente se a RPC de anexo do RH existe, e SECURITY DEFINER com search_path
-- fixo, nao esta executavel por anon e aceita exatamente os 5 argumentos.
SELECT CASE
  WHEN NOT EXISTS (
         SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = 'admissao_anexar_documento_rh'
            AND p.proargtypes = '2950 25 25 25 20'::oidvector)
    THEN 'FALHOU: admissao_anexar_documento_rh ausente ou com assinatura diferente'
  WHEN EXISTS (
         SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = 'admissao_anexar_documento_rh'
            AND NOT p.prosecdef)
    THEN 'FALHOU: admissao_anexar_documento_rh sem SECURITY DEFINER'
  WHEN EXISTS (
         SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
          WHERE n.nspname = 'public' AND p.proname = 'admissao_anexar_documento_rh'
            AND coalesce(array_to_string(p.proconfig, ','), '') NOT LIKE '%search_path=%')
    THEN 'FALHOU: admissao_anexar_documento_rh sem search_path fixo'
  WHEN has_function_privilege('anon', 'public.admissao_anexar_documento_rh(uuid, text, text, text, bigint)', 'EXECUTE')
    THEN 'FALHOU: anon pode executar admissao_anexar_documento_rh'
  WHEN NOT has_function_privilege('authenticated', 'public.admissao_anexar_documento_rh(uuid, text, text, text, bigint)', 'EXECUTE')
    THEN 'FALHOU: authenticated nao pode executar admissao_anexar_documento_rh'
  ELSE 'ok'
END AS resultado;
