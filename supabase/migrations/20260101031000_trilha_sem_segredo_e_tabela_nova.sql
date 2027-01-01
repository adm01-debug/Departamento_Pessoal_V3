-- Nada de credencial na trilha de exclusão.
--
-- O QUE MUDA
-- `arquivar_registro_excluido` gravava a linha inteira em `registros_excluidos`.
-- Doze tabelas que guardam credencial estavam fora de `c_segredos`, então o
-- valor saía da tabela e ficava em uma trilha que não pode ser apagada: token de
-- admissão e de assinatura de contrato, token do relógio de ponto, segredo de
-- webhook, chave da API do WhatsApp, senha do certificado digital, chave privada
-- de push. Excluir a linha virava um jeito de guardar o segredo para sempre.
--
-- `c_segredos` passa a ser conferida contra o nome das colunas, não só contra o
-- nome da tabela, e o gatilho existente é recriado quando a tabela entra na
-- lista. Tabela criada depois desta data entra na trilha já com a marca nova.
--
-- Também: `sst_regimento_papel` (20261229124000) ficou sem gatilho, porque a
-- migration não terminou com `aplicar_trilha_exclusao()`.
--
-- COMO VOLTAR ATRÁS: recriar os gatilhos `zz_exclusao_logica` sem argumento.
-- Sem BEGIN;/COMMIT; de propósito: o lote canônico roda numa transação só.

CREATE OR REPLACE FUNCTION public.arquivar_registro_excluido()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'pg_catalog', 'public' AS $f$
DECLARE
  v_dados   jsonb := to_jsonb(OLD);
  v_omitir  boolean := TG_NARGS > 0 AND TG_ARGV[0] = 'sem_conteudo';
  v_coluna  boolean := false;
  v_empresa uuid;
BEGIN
  -- A lista por tabela continua valendo (não depende de nome de coluna), e o
  -- nome da coluna cobre tabela que entrou depois sem ninguém mexer na função.
  IF NOT v_omitir THEN
    SELECT EXISTS (
      SELECT 1 FROM jsonb_object_keys(v_dados) k
       WHERE k ~* '(token|secret|segredo|senha|password|api_key|private_key|secret_key)'
    ) INTO v_coluna;
    v_omitir := v_coluna;
  END IF;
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
    'auth_gov_br_sessions','push_subscriptions','dp_mcp_config',
    'admissao_tokens','contrato_assinatura_tokens','medidas_ciencia_tokens',
    'ponto_rep_dispositivos','webhooks','webhooks_config','whatsapp_config',
    'configuracoes','certificados_digitais','evento_destinos','esocial_eventos',
    'relatorios_agendados','contrato_token_eventos'];
  c_listas CONSTANT text[] := ARRAY['jornadas_horarios','verbas_rescisorias','cnab_itens','cargos_substitutos'];
  t record; v_n integer := 0;
BEGIN
  -- Gatilho existente com a marca errada também é recriado: reaplicar a função
  -- antes disto não corrigia tabela nenhuma.
  FOR t IN
    SELECT c.oid, c.relname, g.tgnargs AS nargs
      FROM pg_class c
      JOIN pg_trigger g ON g.tgrelid = c.oid AND g.tgname = 'zz_exclusao_logica'
     WHERE c.relnamespace = 'public'::regnamespace
       AND g.tgnargs <> CASE WHEN c.relname = ANY (c_segredos) THEN 1 ELSE 0 END
  LOOP
    EXECUTE format('DROP TRIGGER zz_exclusao_logica ON public.%I', t.relname);
    EXECUTE format('CREATE TRIGGER zz_exclusao_logica BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.arquivar_registro_excluido(%s)',
      t.relname, CASE WHEN t.relname = ANY (c_segredos) THEN quote_literal('sem_conteudo') ELSE '' END);
    v_n := v_n + 1;
  END LOOP;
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

SELECT public.aplicar_trilha_exclusao();
