DO $verify$
DECLARE
  v_src text;
  v_secdef boolean;
BEGIN
  SELECT p.prosrc, p.prosecdef INTO v_src, v_secdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'qa154_encerrar_empresa';

  IF v_src IS NULL THEN
    RAISE EXCEPTION 'funcao public.qa154_encerrar_empresa ausente';
  END IF;
  IF NOT v_secdef THEN
    RAISE EXCEPTION 'qa154_encerrar_empresa deveria ser SECURITY DEFINER';
  END IF;
  IF position('FOR UPDATE' in v_src) = 0 THEN
    RAISE EXCEPTION 'qa154_encerrar_empresa sem FOR UPDATE — dois encerramentos simultaneos revogariam em dobro';
  END IF;
  IF position('is_admin' in v_src) = 0 THEN
    RAISE EXCEPTION 'qa154_encerrar_empresa sem checagem de administrador';
  END IF;
  IF position('EMPRESA_ENCERRADA' in v_src) = 0 THEN
    RAISE EXCEPTION 'qa154_encerrar_empresa nao registra auditoria';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'qa154_status_empresa'
       AND NOT p.prosecdef
  ) THEN
    RAISE EXCEPTION 'qa154_status_empresa deveria ser SECURITY DEFINER';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'empresas'
       AND column_name = 'encerrada_em'
  ) THEN
    RAISE EXCEPTION 'coluna empresas.encerrada_em ausente';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'empresas_encerrada_consistente'
  ) THEN
    RAISE EXCEPTION 'constraint empresas_encerrada_consistente ausente';
  END IF;

  IF has_function_privilege('anon', 'public.qa154_encerrar_empresa(uuid, text, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon nao deveria executar qa154_encerrar_empresa';
  END IF;
  IF NOT has_function_privilege('authenticated', 'public.qa154_encerrar_empresa(uuid, text, uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated deveria executar qa154_encerrar_empresa';
  END IF;
END
$verify$;
