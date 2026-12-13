-- Sidecar de verificacao da etapa 308: falha se o gatilho, a funcao ou a
-- nulabilidade de revogado_por_user_id nao tiverem chegado em producao.
DO $$
DECLARE
  v_funcao boolean;
  v_trigger boolean;
  v_nullable text;
  v_uid_nullable boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'fn_revogar_espelho_ao_alterar_batida'
       AND p.prorettype = 'trigger'::regtype
  ) INTO v_funcao;

  IF NOT v_funcao THEN
    RAISE EXCEPTION 'funcao public.fn_revogar_espelho_ao_alterar_batida() nao existe ou nao e trigger function';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE NOT t.tgisinternal AND n.nspname = 'public'
       AND c.relname = 'batidas_ponto'
       AND t.tgname = 'trg_revogar_espelho_ao_alterar_batida'
       AND (t.tgtype & 4) <> 0   -- INSERT
       AND (t.tgtype & 16) <> 0  -- UPDATE
       AND (t.tgtype & 8) <> 0   -- DELETE
       AND (t.tgtype & 1) <> 0   -- FOR EACH ROW
  ) INTO v_trigger;

  IF NOT v_trigger THEN
    RAISE EXCEPTION 'trigger trg_revogar_espelho_ao_alterar_batida ausente em public.batidas_ponto ou sem os tres verbos';
  END IF;

  SELECT is_nullable INTO v_nullable
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'ponto_espelhos_revogacoes'
     AND column_name = 'revogado_por_user_id';

  v_uid_nullable := (v_nullable = 'YES');

  IF NOT v_uid_nullable THEN
    RAISE EXCEPTION 'ponto_espelhos_revogacoes.revogado_por_user_id continua NOT NULL: revogacao automatica sem usuario vai derrubar a batida';
  END IF;
END $$;
