-- Sidecar de 20261205092000_audit_log_acao_envio_ia.sql.
DO $$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_constraintdef(c.oid) INTO v_def
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public' AND t.relname = 'audit_log'
    AND c.conname = 'audit_log_acao_check';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'verify: constraint audit_log_acao_check ausente';
  END IF;

  IF position($q$'ENVIO_IA'$q$ in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: ENVIO_IA ausente do CHECK de audit_log.acao';
  END IF;

  IF position($q$'AUTO_PURGE'$q$ in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: AUTO_PURGE sumiu do CHECK — regressao da 20261014120000';
  END IF;

  -- Acoes que existiam no CHECK vivo de producao em 05/12/2026 e que a lista
  -- original desta migration esquecia: o DROP+ADD as teria apagado.
  IF position($q$'CALCULATE'$q$ in v_def) = 0
     OR position($q$'TERMINATION_CALC'$q$ in v_def) = 0
     OR position($q$'FOLHA_PROCESS'$q$ in v_def) = 0
     OR position($q$'FOLHA_CLOSE'$q$ in v_def) = 0
     OR position($q$'FOLHA_REOPEN'$q$ in v_def) = 0
     OR position($q$'FOLHA_REPROCESS'$q$ in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: acao viva do CHECK de producao sumiu (CALCULATE/TERMINATION_CALC/FOLHA_*)';
  END IF;

  IF position($q$'ESOCIAL_SEND'$q$ in v_def) = 0 THEN
    RAISE EXCEPTION 'verify: lista canonica perdida';
  END IF;
END $$;
