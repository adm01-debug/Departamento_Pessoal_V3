-- Sidecar de verificacao da 20261128130000 (somente leitura).
-- Prova, no catalogo pos-apply, que validate_ponto_compliance consome a config.
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'validate_ponto_compliance'
       AND p.prosecdef
  ) THEN 'FALHOU: validate_ponto_compliance ausente ou sem SECURITY DEFINER'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'validate_ponto_compliance'
       AND p.prosrc LIKE '%permite_ponto_offline%'
       AND p.prosrc LIKE '%exige_geolocalizacao%'
       AND p.prosrc LIKE '%exige_reconhecimento_facial%'
  ) THEN 'FALHOU: validate_ponto_compliance ainda ignora permite_ponto_offline/exige_geolocalizacao/exige_reconhecimento_facial'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
      JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'validate_ponto_compliance'
       AND p.prosrc LIKE '%conformidade_ponto_logs%'
  ) THEN 'FALHOU: validate_ponto_compliance nao registra alerta em conformidade_ponto_logs'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_trigger t
      JOIN pg_catalog.pg_class c ON c.oid = t.tgrelid
      JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relname = 'batidas_ponto'
       AND t.tgname = 'tr_validate_ponto'
  ) THEN 'FALHOU: trigger tr_validate_ponto ausente em batidas_ponto'
  ELSE 'ok'
END;