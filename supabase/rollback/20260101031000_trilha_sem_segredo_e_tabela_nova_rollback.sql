-- Desfaz 20260101031000_trilha_sem_segredo_e_tabela_nova.sql: o corpo de arquivar_registro_excluido()
-- e o de aplicar_trilha_exclusao() voltam aos da 20261226230000, os gatilhos zz_exclusao_logica das
-- tabelas que guardam credencial voltam a ser sem argumento e as tabelas novas saem da trilha.
--
-- O QUE PERDE: a conferencia por nome de coluna na trilha (token, senha, chave e segredo deixam de ser
-- recortados quando a tabela nao esta em c_segredos), as 13 tabelas de credencial voltam a ser gravadas
-- com conteudo na trilha e sst_regimento_papel, dp_audit_log_2026_07..12, dp_audit_log_2027_01, 02 e
-- default voltam a nao ter trilha.
--
-- O QUE NAO TOCA: a tabela registros_excluidos e o que ja foi gravado nela; as tabelas dp_audit_log_* e
-- sst_regimento_papel ficam; nenhuma linha e apagada.
--
-- AS FUNCOES arquivar_registro_excluido() E aplicar_trilha_exclusao() VOLTAM AO CORPO DA 20261226230000
-- (lido da main em 01/01/2027): sem a conferencia por nome de coluna e com c_segredos so com as 10
-- tabelas originais e c_listas com as 4 listas da main.
--
-- Sem BEGIN;/COMMIT; de proposito: o lote canonico roda numa transacao so.

CREATE OR REPLACE FUNCTION public.arquivar_registro_excluido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_dados   jsonb := to_jsonb(OLD);
  v_omitir  boolean := TG_NARGS > 0 AND TG_ARGV[0] = 'sem_conteudo';
  v_empresa uuid;
BEGIN
  IF v_omitir THEN
    SELECT COALESCE(jsonb_object_agg(k.key, k.value), '{}'::jsonb) INTO v_dados
      FROM jsonb_each(v_dados) k
     WHERE k.key !~* '(secret|segredo|token|hash|key|chave|pass|senha|pin|cod|endpoint|auth|p256dh|cred|public|challenge|backup|valu|valor|config)';
  END IF;
  v_empresa := CASE WHEN TG_TABLE_NAME = 'empresas' THEN (v_dados->>'id')::uuid
                    ELSE NULLIF(v_dados->>'empresa_id', '')::uuid END;
  IF v_empresa IS NULL AND v_dados->>'colaborador_id' IS NOT NULL THEN
    SELECT c.empresa_id INTO v_empresa FROM public.colaboradores c
     WHERE c.id::text = v_dados->>'colaborador_id';
  END IF;

  INSERT INTO public.registros_excluidos
    (lote, tabela, registro_id, empresa_id, dados, sem_conteudo, excluido_por, origem)
  VALUES (
    pg_catalog.txid_current(), TG_TABLE_NAME, v_dados->>'id', v_empresa,
    v_dados, v_omitir, auth.uid(),
    jsonb_strip_nulls(jsonb_build_object(
      'papel',   COALESCE(auth.role(), session_user::text),
      'metodo',  NULLIF(current_setting('request.method', true), ''),
      'caminho', NULLIF(current_setting('request.path', true), ''),
      'cascata', CASE WHEN pg_trigger_depth() > 1 THEN true END)));
  RETURN OLD;
END $f$;
REVOKE ALL ON FUNCTION public.arquivar_registro_excluido() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.aplicar_trilha_exclusao()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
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
END $f$;
REVOKE ALL ON FUNCTION public.aplicar_trilha_exclusao() FROM PUBLIC, anon, authenticated;

-- Os 13 gatilhos que a 2245 recriou com a marca 'sem_conteudo' voltam a ser sem argumento.
DO $r$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.oid::regclass AS rel, c.relname
             FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND g.tgname = 'zz_exclusao_logica' AND NOT g.tgisinternal
              AND g.tgnargs > 0
              AND c.relname IN ('admissao_tokens','certificados_digitais','configuracoes','contrato_assinatura_tokens','contrato_token_eventos','esocial_eventos','evento_destinos','medidas_ciencia_tokens','ponto_rep_dispositivos','relatorios_agendados','webhooks','webhooks_config','whatsapp_config')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica ON %s', t.rel);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON %s FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido()', t.rel);
  END LOOP;
END $r$;

-- As tabelas que a 2245 pos na trilha saem dela: os 4 gatilhos zz_exclusao_logica* delas saem, se existirem.
DO $n$
DECLARE t record;
BEGIN
  FOR t IN SELECT c.oid::regclass AS rel
             FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind IN ('r','p')
              AND c.relname IN ('dp_audit_log_2026_07','dp_audit_log_2026_08','dp_audit_log_2026_09','dp_audit_log_2026_10','dp_audit_log_2026_11','dp_audit_log_2026_12','dp_audit_log_2027_01','dp_audit_log_2027_02','dp_audit_log_default','sst_regimento_papel')
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_inicio ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_uma_por_vez ON %s', t.rel);
    EXECUTE format('DROP TRIGGER IF EXISTS zz_exclusao_logica_sem_truncate ON %s', t.rel);
  END LOOP;
END $n$;
