CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  -- Contador/fila técnica sem informação de negócio: o descarte faz parte do uso.
  c_tecnicas CONSTANT text[] := ARRAY['rate_limits','ciencia_rate_limits','login_rate_limits',
    'idempotency_keys','govbr_auth_state','webauthn_challenges','colaboradores_pin_origem',
    'query_telemetry','metricas_processamento',
    'registros_excluidos'];
  -- Credencial: registra que foi excluída, sem guardar o segredo.
  c_segredos CONSTANT text[] := ARRAY['user_mfa','webauthn_credentials','password_history',
    'password_reset_requests','verification_tokens','colaboradores_pin','user_sessions',
    'auth_gov_br_sessions','push_subscriptions','dp_mcp_config'];
  c_listas CONSTANT text[] := ARRAY['jornadas_horarios','verbas_rescisorias','cnab_itens','cargos_substitutos'];
  t record; v_n integer := 0;
BEGIN
  FOR t IN
    SELECT c.oid, c.relname FROM pg_class c
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind IN ('r','p') AND NOT c.relispartition
       AND c.relname <> ALL (c_tecnicas)
       AND NOT EXISTS (SELECT 1 FROM pg_trigger g WHERE g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica')
     ORDER BY c.relname
  LOOP
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_inicio BEFORE DELETE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_filha') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_uma_por_vez BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_em_massa(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_listas) THEN quote_literal('lista_filha') ELSE '' END);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica_sem_truncate BEFORE TRUNCATE ON public.%I FOR EACH STATEMENT EXECUTE FUNCTION public.barrar_truncate()', t.relname);
    IF t.relname IN ('colaboradores','empresas') THEN
      EXECUTE format('CREATE TRIGGER zz_exclusao_logica_barrada BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.barrar_exclusao_cadastro_principal()', t.relname);
    END IF;
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $function$
