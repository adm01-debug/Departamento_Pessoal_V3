-- Verifica 20261222153000_rls_audit_delete_triggers_tenants.sql
DO $$
DECLARE
  faltando text[];
BEGIN
  SELECT array_agg(e.trigger_name ORDER BY e.trigger_name) INTO faltando
  FROM (VALUES
    ('trg_audit_delete_asos', 'asos'),
    ('trg_audit_delete_beneficios', 'beneficios'),
    ('trg_audit_delete_contas_bancarias', 'contas_bancarias'),
    ('trg_audit_delete_dependentes', 'dependentes'),
    ('trg_audit_delete_despesas', 'despesas'),
    ('trg_audit_delete_documentos', 'documentos'),
    ('trg_audit_delete_ferias', 'ferias'),
    ('trg_audit_delete_folhas_pagamento', 'folhas_pagamento'),
    ('trg_audit_delete_historico_rescisoes', 'historico_rescisoes'),
    ('trg_prevent_empty_empresa_admissoes', 'admissoes'),
    ('trg_prevent_empty_empresa_batidas_ponto', 'batidas_ponto'),
    ('trg_prevent_empty_empresa_colaboradores', 'colaboradores'),
    ('trg_prevent_empty_empresa_despesas', 'despesas'),
    ('trg_prevent_empty_empresa_folhas_pagamento', 'folhas_pagamento'),
    ('trg_prevent_empty_empresa_registros_ponto', 'registros_ponto')
  ) AS e(trigger_name, table_name)
  WHERE NOT EXISTS (
    SELECT 1
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE t.tgname = e.trigger_name
      AND c.relname = e.table_name
      AND n.nspname = 'public'
      AND NOT t.tgisinternal
  );

  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'gatilhos de resgate ausentes: %', array_to_string(faltando, ', ');
  END IF;

  RAISE NOTICE 'ok: 15 gatilhos de resgate presentes';
END
$$;
