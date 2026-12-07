-- Sidecar de 20261207090000_rpc_pode_aprovar_colaboradores_lote.sql.
DO $$
DECLARE
  v_oid oid;
  v_def text;
  v_tipos text;
BEGIN
  SELECT p.oid, pg_get_functiondef(p.oid) INTO v_oid, v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaboradores';

  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'verify: função pode_aprovar_colaboradores ausente';
  END IF;

  -- A regra tem de continuar delegada à função individual: se alguém reescrever
  -- a lógica aqui, as duas versões divergem e uma das telas autoriza errado.
  IF position('pode_aprovar_colaborador(' in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: lote deixou de delegar a pode_aprovar_colaborador';
  END IF;

  IF position('SET search_path' in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: search_path fixo ausente (SECURITY DEFINER)';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = v_oid AND prosecdef) THEN
    RAISE EXCEPTION 'verify: função em lote não é SECURITY DEFINER';
  END IF;

  -- Contrato com o front (avaliacaoService.listarAprovacoesEmLote).
  SELECT pg_get_function_result(v_oid) INTO v_tipos;
  IF v_tipos IS NULL
     OR position('colaborador_id' in v_tipos) = 0
     OR position('permitido' in v_tipos) = 0 THEN
    RAISE EXCEPTION 'verify: contrato de saída (colaborador_id, permitido) mudou — era %', v_tipos;
  END IF;

  -- A função individual continua existindo (outras telas dependem dela).
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaborador'
  ) THEN
    RAISE EXCEPTION 'verify: pode_aprovar_colaborador individual sumiu';
  END IF;

  -- Lote vazio não pode estourar nem devolver linha fantasma.
  IF EXISTS (SELECT 1 FROM public.pode_aprovar_colaboradores(ARRAY[]::uuid[])) THEN
    RAISE EXCEPTION 'verify: array vazio devolveu linhas';
  END IF;
END $$;