-- ok só se pagar_desligamento existe, grava em trct e em grrf (corpo lido ao
-- vivo via pg_get_functiondef, não só o arquivo), continua SECURITY DEFINER
-- e com EXECUTE só para service_role (sem reabrir para authenticated/anon).
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE oid = to_regprocedure('public.pagar_desligamento(uuid,text,uuid)')
  )
    THEN 'FALHOU: pagar_desligamento(uuid,text,uuid) ausente'
  WHEN pg_get_functiondef('public.pagar_desligamento(uuid,text,uuid)'::regprocedure) NOT LIKE '%INSERT INTO public.trct%'
    THEN 'FALHOU: pagar_desligamento nao grava em public.trct'
  WHEN pg_get_functiondef('public.pagar_desligamento(uuid,text,uuid)'::regprocedure) NOT LIKE '%INSERT INTO public.grrf%'
    THEN 'FALHOU: pagar_desligamento nao grava em public.grrf'
  WHEN pg_get_functiondef('public.pagar_desligamento(uuid,text,uuid)'::regprocedure) NOT LIKE '%SECURITY DEFINER%'
    THEN 'FALHOU: pagar_desligamento deixou de ser SECURITY DEFINER'
  WHEN has_function_privilege('authenticated', 'public.pagar_desligamento(uuid,text,uuid)', 'EXECUTE')
    THEN 'FALHOU: authenticated ganhou EXECUTE em pagar_desligamento'
  WHEN has_function_privilege('anon', 'public.pagar_desligamento(uuid,text,uuid)', 'EXECUTE')
    THEN 'FALHOU: anon ganhou EXECUTE em pagar_desligamento'
  WHEN NOT has_function_privilege('service_role', 'public.pagar_desligamento(uuid,text,uuid)', 'EXECUTE')
    THEN 'FALHOU: service_role perdeu EXECUTE em pagar_desligamento'
  ELSE 'ok'
END;
