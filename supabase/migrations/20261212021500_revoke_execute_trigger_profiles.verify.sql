-- Sidecar de verificacao da 20261212021500. Roda no fim da transacao do
-- apply/verify, com o role admin do pipeline.
--
-- Prova tres coisas de uma vez: (1) anon e authenticated perderam o EXECUTE
-- herdado de PUBLIC; (2) o dono da funcao e o service_role continuam podendo
-- executa-la (nao revogamos de quem precisa); (3) o gatilho que depende dela
-- continua ativo em public.profiles -- o REVOKE nao pode ter custado o
-- congelamento de role_display, que e a protecao contra escalada de privilegio.
SELECT CASE
  WHEN has_function_privilege('anon', 'public.profiles_congela_colunas_privilegiadas()', 'EXECUTE')
    OR has_function_privilege('authenticated', 'public.profiles_congela_colunas_privilegiadas()', 'EXECUTE')
    THEN 'FALHOU: anon/authenticated ainda executam profiles_congela_colunas_privilegiadas()'
  WHEN NOT has_function_privilege('service_role', 'public.profiles_congela_colunas_privilegiadas()', 'EXECUTE')
    THEN 'FALHOU: o REVOKE tirou o EXECUTE do service_role, que precisa da rotina'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_trigger
     WHERE tgrelid = 'public.profiles'::regclass
       AND tgname = 'trg_profiles_congela_colunas_privilegiadas'
       AND tgenabled <> 'D')
    THEN 'FALHOU: gatilho trg_profiles_congela_colunas_privilegiadas nao esta ativo em public.profiles'
  ELSE 'ok'
END;
