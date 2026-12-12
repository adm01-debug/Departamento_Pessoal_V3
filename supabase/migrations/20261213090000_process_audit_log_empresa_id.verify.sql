-- =============================================================================
-- Sidecar de verificacao da 20261213090000_process_audit_log_empresa_id.sql
-- Roda no dry-run (antes do COMMIT) e depois do apply, no canonico.
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.
-- =============================================================================

DO $verify$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef('public.process_audit_log()'::regprocedure) INTO v_def;

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'FALHOU: public.process_audit_log() nao existe no banco';
  END IF;

  IF position('empresa_id' in v_def) = 0 THEN
    RAISE EXCEPTION 'FALHOU: process_audit_log() continua sem citar empresa_id (etapa 151 nao aplicada)';
  END IF;

  IF position('auditoria_logs' in v_def) = 0 THEN
    RAISE EXCEPTION 'FALHOU: process_audit_log() deixou de gravar em auditoria_logs';
  END IF;
END;
$verify$;

-- A coluna existe e aceita nulo (linhas historicas sem backfill continuam validas).
SELECT CASE
  WHEN EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'auditoria_logs'
       AND column_name = 'empresa_id'
       AND is_nullable = 'YES'
  ) THEN 'ok'
  ELSE 'FALHOU: auditoria_logs.empresa_id ausente ou NOT NULL (backfill impossivel na trilha)'
END;

-- Os tres gatilhos que dependem da funcao continuam ligados a ela: a redefinicao
-- e aditiva, ninguem perde a trilha.
SELECT CASE
  WHEN count(*) = 3 THEN 'ok'
  ELSE 'FALHOU: esperados 3 gatilhos apontando para process_audit_log(), encontrados ' || count(*)::text
END
  FROM pg_trigger
 WHERE tgfoid = 'public.process_audit_log()'::regprocedure
   AND NOT tgisinternal;

-- A trilha segue imutavel: as guardas append-only nao foram removidas por esta
-- migration, portanto nenhuma linha antiga p?de ser regravada com empresa_id.
SELECT CASE
  WHEN count(*) >= 2 THEN 'ok'
  ELSE 'FALHOU: guardas append-only de auditoria_logs sumiram (esperadas >= 2, encontradas ' || count(*)::text || ')'
END
  FROM pg_trigger
 WHERE tgrelid = 'public.auditoria_logs'::regclass
   AND NOT tgisinternal;
