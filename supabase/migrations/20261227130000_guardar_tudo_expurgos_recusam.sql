-- Guardar tudo, para sempre: o que ainda apagava histórico passa a recusar.
--
--   1. Cinco funções de expurgo recusam. O corpo de cada uma fica como estava, e a
--      simulação (p_dry_run = true), que só conta, continua funcionando.
--   2. Desligar uma pessoa deixa de agendar a anonimização dela. A fila não muda.
--   3. Encerrar empresa arquiva os vínculos de acesso antes de revogá-los.
--      A auditoria não aceitava a ação EMPRESA_ENCERRADA e o encerramento falhava sempre:
--      passa a STATUS_CHANGE, com o evento no detalhe.
--
-- Nenhuma linha é apagada por esta migration. Pode rodar mais de uma vez.
-- Para voltar (só com ordem do dono): recriar as funções das migrations de origem e o gatilho
--   CREATE TRIGGER trigger_lgpd_limpeza_desligamento AFTER UPDATE ON public.colaboradores
--     FOR EACH ROW EXECUTE FUNCTION public.agendar_limpeza_pos_desligamento();

-- 1. Expurgos recusam ---------------------------------------------------------

CREATE OR REPLACE FUNCTION public.run_lgpd_purge(p_dry_run boolean DEFAULT false)
 RETURNS TABLE(tabela text, deleted integer, batches integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  p            record;
  v_batch      constant integer := 5000;
  v_max_batch  constant integer := 40;
  v_deleted    integer;
  v_total      integer;
  v_batches    integer;
BEGIN
  IF p_dry_run IS NOT TRUE THEN
    RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';
  END IF;

  IF NOT p_dry_run THEN
    PERFORM set_config('app.audit_log_purge', 'on', true);
  END IF;

  FOR p IN
    SELECT r.tabela AS t, r.coluna_data AS c, r.dias AS d
      FROM public.lgpd_retencao_logs r
     WHERE r.ativo
     ORDER BY r.tabela
  LOOP
    CONTINUE WHEN to_regclass('public.' || quote_ident(p.t)) IS NULL;
    CONTINUE WHEN NOT EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = p.t AND column_name = p.c
    );

    v_total := 0;
    v_batches := 0;

    BEGIN
      IF p.t = 'audit_log'
         AND NOT p_dry_run
         AND to_regprocedure('public._purge_audit_log_internal(integer)') IS NOT NULL
      THEN
        v_total   := public._purge_audit_log_internal(GREATEST(p.d, 30));
        v_batches := 1;
      ELSIF p_dry_run THEN
        EXECUTE format(
          'SELECT count(*)::integer FROM public.%I WHERE %I < now() - ($1 || '' days'')::interval',
          p.t, p.c
        ) INTO v_total USING p.d;
      ELSE
        LOOP
          EXIT WHEN v_batches >= v_max_batch;
          EXECUTE format(
            'WITH vitimas AS (
               SELECT ctid FROM public.%I
                WHERE %I < now() - ($1 || '' days'')::interval
                LIMIT %s
             )
             DELETE FROM public.%I x USING vitimas v WHERE x.ctid = v.ctid',
            p.t, p.c, v_batch, p.t
          ) USING p.d;
          GET DIAGNOSTICS v_deleted = ROW_COUNT;
          v_total   := v_total + v_deleted;
          v_batches := v_batches + 1;
          EXIT WHEN v_deleted < v_batch;
        END LOOP;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'run_lgpd_purge: tabela % falhou (%) — lote segue', p.t, SQLERRM;
      v_total := 0;
    END;

    tabela  := p.t;
    deleted := v_total;
    batches := v_batches;
    RETURN NEXT;
  END LOOP;

  -- O bypass do append-only não pode vazar para writes posteriores na mesma
  -- transação (SEC_0003). Em erro, a transação aborta e o GUC morre com ela.
  IF NOT p_dry_run THEN
    PERFORM set_config('app.audit_log_purge', 'off', true);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.purge_old_records(p_tabela text, p_dias integer DEFAULT NULL::integer, p_batch_size integer DEFAULT NULL::integer, p_dry_run boolean DEFAULT false)
 RETURNS TABLE(deleted_count bigint, batch_count integer, cutoff_date timestamp with time zone, dry_run boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_dias      INTEGER;
  v_batch     INTEGER;
  v_cutoff    TIMESTAMPTZ;
  v_total     BIGINT := 0;
  v_batches   INTEGER := 0;
  v_deleted   INTEGER;
  v_cfg_dias  INTEGER;
  v_cfg_batch INTEGER;
BEGIN
  IF p_dry_run IS NOT TRUE THEN
    RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';
  END IF;


    SELECT dias, batch_size INTO v_cfg_dias, v_cfg_batch
    FROM public.config_retencao
    WHERE tabela = p_tabela AND ativo = true AND legal_hold = false;

    IF NOT FOUND THEN
      RAISE NOTICE 'Tabela % sem retencao ativa ou em hold legal.', p_tabela;
      RETURN QUERY SELECT BIGINT '0', 0, NULL::TIMESTAMPTZ, p_dry_run;
      RETURN;
    END IF;

    v_dias   := COALESCE(p_dias, v_cfg_dias);
    v_batch  := COALESCE(p_batch_size, v_cfg_batch, 10000);
    v_cutoff := NOW() - (v_dias || ' days')::INTERVAL;

    RAISE NOTICE 'Purge: % | dias=% | batch=% | cutoff=% | dry_run=%',
      p_tabela, v_dias, v_batch, v_cutoff, p_dry_run;

    <<batch_loop>>
    LOOP
      IF p_dry_run THEN
        EXECUTE format('SELECT COUNT(*) FROM %I WHERE created_at < %L',
          p_tabela, v_cutoff)
          INTO v_deleted;
        v_total := v_total + v_deleted;
        EXIT batch_loop;
      END IF;

      EXECUTE format(
        'DELETE FROM %I WHERE ctid IN ('
        '  SELECT ctid FROM %I WHERE created_at < %L LIMIT %s'
        ')',
        p_tabela, p_tabela, v_cutoff, v_batch
      );
      GET DIAGNOSTICS v_deleted = ROW_COUNT;

      EXIT batch_loop WHEN v_deleted = 0;
      v_total   := v_total + v_deleted;
      v_batches := v_batches + 1;

      IF v_batches % 10 = 0 THEN
        RAISE NOTICE '  batch %: deletadas % (total: %)', v_batches, v_deleted, v_total;
      END IF;
    END LOOP batch_loop;

    RETURN QUERY SELECT v_total, v_batches, v_cutoff, p_dry_run;
END;
$function$;

CREATE OR REPLACE FUNCTION public.purge_audit_log_old(_dias integer DEFAULT 365)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _deleted integer;
BEGIN
  RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';

  IF _dias < 30 THEN
    RAISE EXCEPTION 'Retenção mínima de 30 dias por compliance';
  END IF;
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Apenas administradores podem purgar audit_log'
      USING ERRCODE = '42501';
  END IF;

  WITH del AS (
    DELETE FROM public.audit_log
    WHERE created_at < now() - (_dias || ' days')::interval
    RETURNING 1
  )
  SELECT count(*) INTO _deleted FROM del;

  RETURN _deleted;
END;
$function$;

CREATE OR REPLACE FUNCTION public.dp_telemetria_purgar(_antes timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_removidas integer;
BEGIN
  RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';

  IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'telemetria: somente admin' USING ERRCODE = '42501';
  END IF;

  IF _antes IS NULL OR _antes > now() - interval '24 hours' THEN
    RAISE EXCEPTION 'telemetria: o corte da purga precisa ser anterior a 24h' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.query_telemetry t
   WHERE t.created_at < _antes
     AND (t.empresa_id IS NULL OR public.pertence_a_empresa(t.empresa_id));

  GET DIAGNOSTICS v_removidas = ROW_COUNT;
  RETURN v_removidas;
END
$function$;

CREATE OR REPLACE FUNCTION public.purgar_ferias_reconciliacao_logs_antigos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_deleted integer;
BEGIN
  RAISE EXCEPTION 'Expurgo desligado: os registros do sistema são guardados para sempre.' USING ERRCODE = '0A000';

  DELETE FROM public.ferias_reconciliacao_logs
  WHERE executado_em < now() - interval '90 days';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$function$;

-- 2. Desligar não agenda anonimização ----------------------------------------

DROP TRIGGER IF EXISTS trigger_lgpd_limpeza_desligamento ON public.colaboradores;

-- 3. Vínculo de empresa encerrada vai para o arquivo --------------------------

CREATE TABLE IF NOT EXISTS public.user_empresas_arquivo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vinculo_id uuid NOT NULL,
  user_id uuid NOT NULL,
  empresa_id uuid NOT NULL REFERENCES public.empresas(id) ON DELETE RESTRICT,
  is_default boolean,
  vinculo_criado_em timestamptz,
  motivo text NOT NULL,
  arquivado_por uuid,
  arquivado_em timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.user_empresas_arquivo IS
  'Vínculos de acesso retirados de user_empresas. Só entra linha; nenhuma tela altera ou apaga.';
CREATE INDEX IF NOT EXISTS idx_user_empresas_arquivo_empresa ON public.user_empresas_arquivo (empresa_id);

ALTER TABLE public.user_empresas_arquivo ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_empresas_arquivo FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.user_empresas_arquivo TO authenticated;
-- audit-migration-style: allow-silent-drop policy criada nesta migration; o drop so permite reaplicar
DROP POLICY IF EXISTS user_empresas_arquivo_admin_le ON public.user_empresas_arquivo;
CREATE POLICY user_empresas_arquivo_admin_le ON public.user_empresas_arquivo
  FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.qa154_encerrar_empresa(p_empresa_id uuid, p_motivo text, p_user_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  _uid uuid := COALESCE(p_user_id, auth.uid());
  _razao text;
  _ja_encerrada timestamptz;
  _ativas int;
  _revogados int;
  _agora timestamptz := now();
BEGIN
  IF _uid IS NOT NULL AND NOT public.is_admin(_uid) THEN
    RAISE EXCEPTION 'QA-154: apenas administradores podem encerrar empresas'
      USING ERRCODE = '42501';
  END IF;

  -- Trava a linha: dois encerramentos simultaneos da mesma empresa nao podem
  -- revogar vinculo duas vezes nem gravar auditoria em dobro.
  SELECT razao_social, encerrada_em
    INTO _razao, _ja_encerrada
    FROM public.empresas
   WHERE id = p_empresa_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'QA-154: empresa % nao encontrada', p_empresa_id
      USING ERRCODE = 'P0002';
  END IF;

  IF _ja_encerrada IS NOT NULL THEN
    RAISE EXCEPTION 'QA-154: empresa % ja encerrada em %', p_empresa_id, _ja_encerrada
      USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO _ativas
    FROM public.empresas
   WHERE COALESCE(ativa, true)
     AND encerrada_em IS NULL
     AND id <> p_empresa_id;

  IF _ativas = 0 THEN
    RAISE EXCEPTION 'QA-154: % e a unica empresa ativa — encerrar deixaria o sistema sem empresa utilizavel', _razao
      USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.empresas
     SET ativa = false,
         encerrada_em = _agora,
         encerrada_motivo = NULLIF(btrim(COALESCE(p_motivo, '')), ''),
         encerrada_por = _uid,
         updated_at = _agora
   WHERE id = p_empresa_id;

  INSERT INTO public.user_empresas_arquivo
    (vinculo_id, user_id, empresa_id, is_default, vinculo_criado_em, motivo, arquivado_por, arquivado_em)
  SELECT ue.id, ue.user_id, ue.empresa_id, ue.is_default, ue.created_at, 'empresa encerrada', _uid, _agora
    FROM public.user_empresas AS ue
   WHERE ue.empresa_id = p_empresa_id;

  DELETE FROM public.user_empresas WHERE empresa_id = p_empresa_id;
  GET DIAGNOSTICS _revogados = ROW_COUNT;

  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, dados_novos)
  VALUES (
    'empresas',
    p_empresa_id,
    'STATUS_CHANGE',
    _uid,
    jsonb_build_object(
      'evento', 'EMPRESA_ENCERRADA',
      'razao_social', _razao,
      'motivo', NULLIF(btrim(COALESCE(p_motivo, '')), ''),
      'vinculos_revogados', _revogados,
      'qa154', 'encerramento_arquivamento'
    )
  );

  RETURN jsonb_build_object(
    'ok', true,
    'encerrada_em', _agora,
    'vinculos_revogados', _revogados
  );
END
$function$;
