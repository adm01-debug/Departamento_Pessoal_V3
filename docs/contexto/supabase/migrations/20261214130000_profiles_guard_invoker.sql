-- Corrige a funcao de congelamento de colunas privilegiadas de public.profiles:
-- SECURITY DEFINER -> SECURITY INVOKER.
--
-- O DEFEITO, medido ao vivo no banco canonico em 2026-12-14:
--   `profiles_congela_colunas_privilegiadas` e SECURITY DEFINER e o guard dela
--   compara `current_user <> 'service_role'`. Dentro de DEFINER o `current_user`
--   e o DONO da funcao (`postgres`), nunca `service_role` -- logo o guard e
--   sempre verdadeiro e o congelamento pega TODO UPDATE.
--
--   Prova em transacao descartavel (BEGIN/ROLLBACK), com a funcao como esta hoje:
--     UPDATE direto como postgres    -> govbr_uid continua NULL (congelado)
--     UPDATE como service_role       -> govbr_uid continua NULL (congelado)
--   Ou seja: nenhum caminho grava `govbr_uid`, `gov_br_vinculado`, `gov_br_nivel`,
--   `govbr_nivel_autenticacao`, `cpf_validado_govbr` ou `role_display` depois do
--   INSERT. A vinculacao gov.br (edge auth-gov-br grava com a service_role) e
--   qualquer atribuicao de cargo pelo backend passam a nao gravar nada, com o
--   UPDATE retornando sucesso -- falha silenciosa.
--
--   Com SECURITY INVOKER, medido na mesma transacao:
--     UPDATE como postgres     -> NULL (congelado; correto, nao e service_role)
--     UPDATE como service_role -> 'probe' gravado (correto)
--
--   O .verify.sql da 20261129140000 ja exigia `NOT prosecdef` (a correcao ja
--   estava especificada no repo), mas a migration da main criou a funcao como
--   DEFINER. Esta migration fecha a divergencia.
--
-- Alvo: so a volatilidade de seguranca da funcao. O corpo (quais colunas
-- congela) nao muda. Idempotente: ALTER de algo que ja e INVOKER e no-op.

DO $mig$
DECLARE
  v_oid oid;
  v_prosecdef boolean;
BEGIN
  SELECT p.oid, p.prosecdef INTO v_oid, v_prosecdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'profiles_congela_colunas_privilegiadas'
     AND pg_get_function_identity_arguments(p.oid) = '';

  IF v_oid IS NULL THEN
    RAISE NOTICE 'profiles_congela_colunas_privilegiadas ausente neste banco: migration inerte';
    RETURN;
  END IF;

  IF NOT v_prosecdef THEN
    RAISE NOTICE 'profiles_congela_colunas_privilegiadas ja e SECURITY INVOKER: nada a fazer';
    RETURN;
  END IF;

  ALTER FUNCTION public.profiles_congela_colunas_privilegiadas() SECURITY INVOKER;
  RAISE NOTICE 'profiles_congela_colunas_privilegiadas: SECURITY DEFINER -> SECURITY INVOKER';
END;
$mig$;
