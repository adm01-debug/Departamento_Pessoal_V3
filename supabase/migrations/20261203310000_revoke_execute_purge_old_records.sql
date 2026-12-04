-- QA-048 (TR-15): fechar a porta de `purge_old_records`.
--
-- `public.purge_old_records(text, integer, integer, boolean)` e SECURITY
-- DEFINER e apaga linhas de QUALQUER tabela com `created_at`. O REVOKE que
-- restringiria o acesso foi escrito APENAS EM COMENTARIO na migration de
-- origem (`20260724130000_p3_065_lgpd_retencao_purge.sql:75-77`) — e no
-- Postgres toda funcao nasce com EXECUTE para PUBLIC. A migration em massa
-- `20261015170000_ci_auditor_revoke_public_secdef.sql` lista 18 funcoes
-- nominalmente e nao inclui esta; a policy de default privileges
-- (`20261018170000`) so vale para funcoes futuras.
--
-- Este arquivo faz duas coisas:
--   (1) REVOKE de PUBLIC/anon/authenticated e GRANT so para service_role.
--   (2) Fecha a guarda contornavel do corpo: com `p_dias` explicito o ELSE
--       ignorava `config_retencao` e deletava direto
--       (`purge_old_records('colaboradores', 0)`). A lista branca passa a
--       valer SEMPRE — nao so quando `p_dias` vem nulo.
--
-- Guardado em bloco `DO`/`IF EXISTS` para nao falhar se a funcao nao existir
-- no ambiente (o canonico aponta que `run_lgpd_purge`, da mesma migration,
-- nao existe; `purge_old_records` precisa ser confirmada no catalogo).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'purge_old_records'
  ) THEN
    RAISE NOTICE 'QA-048: purge_old_records nao existe neste ambiente — nada a revogar.';
    RETURN;
  END IF;

  EXECUTE 'REVOKE ALL ON FUNCTION public.purge_old_records(text, integer, integer, boolean)
           FROM PUBLIC, anon, authenticated';
  EXECUTE 'GRANT EXECUTE ON FUNCTION public.purge_old_records(text, integer, integer, boolean)
           TO service_role';

  -- (2) Mesma funcao, agora exigindo config_retencao ativa em QUALQUER caminho.
  EXECUTE $fn$
  CREATE OR REPLACE FUNCTION public.purge_old_records(
    p_tabela      TEXT,
    p_dias        INTEGER DEFAULT NULL,
    p_batch_size  INTEGER DEFAULT NULL,
    p_dry_run     BOOLEAN DEFAULT false
  )
  RETURNS TABLE(deleted_count BIGINT, batch_count INTEGER, cutoff_date TIMESTAMPTZ, dry_run BOOLEAN)
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public
  AS $body$
  DECLARE
    v_dias       INTEGER;
    v_batch      INTEGER;
    v_cutoff     TIMESTAMPTZ;
    v_total      BIGINT := 0;
    v_batches    INTEGER := 0;
    v_deleted    INTEGER;
    v_cfg_dias   INTEGER;
    v_cfg_batch  INTEGER;
  BEGIN
    -- QA-048: a lista branca de `config_retencao` vale SEMPRE. Antes, passar
    -- `p_dias` explicitamente pulava a checagem e liberava DELETE em qualquer
    -- tabela. `p_dias`/`p_batch_size` agora so SOBRESCREVEM o que estiver
    -- configurado, nunca substituem a exigencia de configuracao ativa.
    SELECT dias, batch_size INTO v_cfg_dias, v_cfg_batch
    FROM public.config_retencao
    WHERE tabela = p_tabela AND ativo = true AND legal_hold = false;

    IF NOT FOUND THEN
      RAISE NOTICE 'Tabela % não tem retenção ativa ou está em hold legal.', p_tabela;
      RETURN QUERY SELECT BIGINT '0', 0, NULL::TIMESTAMPTZ, p_dry_run;
      RETURN;
    END IF;

    v_dias  := COALESCE(p_dias, v_cfg_dias);
    v_batch := COALESCE(p_batch_size, v_cfg_batch, 10000);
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

      -- QA-048: era `EXECUTE ... INTO v_deleted` direto no DELETE. `EXECUTE`
      -- sem `INTO` devolve as linhas afetadas em `GET DIAGNOSTICS`, nao como
      -- resultset — o INTO falhava em runtime com
      -- "INTO used with a command that cannot return data", ou seja o expurgo
      -- NUNCA apagava nada. Agora o comando roda e a contagem vem do diagnostics.
      EXECUTE format(
        'DELETE FROM %I WHERE ctid IN ('
        '  SELECT ctid FROM %I WHERE created_at < %L LIMIT %s'
        ')',
        p_tabela, p_tabela, v_cutoff, v_batch
      );
      GET DIAGNOSTICS v_deleted = ROW_COUNT;

      EXIT batch_loop WHEN v_deleted = 0;
      v_total  := v_total + v_deleted;
      v_batches := v_batches + 1;
    END LOOP;

    RETURN QUERY SELECT v_total, v_batches, v_cutoff, p_dry_run;
  END;
  $body$;
  $fn$;
END $$;
