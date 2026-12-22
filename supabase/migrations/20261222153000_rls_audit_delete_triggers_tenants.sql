-- Resgate do PR #1829 (banco Docker orfao `supabase_db_/postgres`).
--
-- `20260719190000_audit_delete_trigger.sql` cria `trg_audit_delete_*` em 10 tabelas
-- dentro de um DO com EXCEPTION por iteracao; `trg_audit_delete_colaboradores` falha
-- no ambiente em que a migration rodou e nao ha garantia de quantos gatilhos de fato
-- ficaram criados. Este lote cria (idempotente) os 10 gatilhos de auditoria de DELETE
-- mais os 6 de `empresa_id` vazio, e o verify exige que os 16 existam.
--
-- Nao aplica `fn_double` (sonda sem chamador) nem `registrar_batida_ponto_legado`
-- (assinatura identica a `registrar_batida_ponto` da main, sem chamador; recriar criaria
-- sobrecarga ambigua na RPC). Ver docs/resgate-bd-docker/README.md.

DO $$
DECLARE
  item RECORD;
BEGIN
  FOR item IN
    SELECT * FROM (VALUES
      ('trg_audit_delete_asos', 'asos', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_beneficios', 'beneficios', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_contas_bancarias', 'contas_bancarias', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_dependentes', 'dependentes', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_despesas', 'despesas', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_documentos', 'documentos', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_ferias', 'ferias', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_folhas_pagamento', 'folhas_pagamento', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_audit_delete_historico_rescisoes', 'historico_rescisoes', 'audit_delete_operation', 'BEFORE DELETE'),
      ('trg_prevent_empty_empresa_admissoes', 'admissoes', 'prevent_empty_empresa_id', 'BEFORE INSERT OR UPDATE'),
      ('trg_prevent_empty_empresa_batidas_ponto', 'batidas_ponto', 'prevent_empty_empresa_id', 'BEFORE INSERT OR UPDATE'),
      ('trg_prevent_empty_empresa_colaboradores', 'colaboradores', 'prevent_empty_empresa_id', 'BEFORE INSERT OR UPDATE'),
      ('trg_prevent_empty_empresa_despesas', 'despesas', 'prevent_empty_empresa_id', 'BEFORE INSERT OR UPDATE'),
      ('trg_prevent_empty_empresa_folhas_pagamento', 'folhas_pagamento', 'prevent_empty_empresa_id', 'BEFORE INSERT OR UPDATE'),
      ('trg_prevent_empty_empresa_registros_ponto', 'registros_ponto', 'prevent_empty_empresa_id', 'BEFORE INSERT OR UPDATE')
    ) AS t(trigger_name, table_name, function_name, event)
  LOOP
    IF to_regclass(format('public.%I', item.table_name)) IS NULL THEN
      RAISE NOTICE 'tabela % ausente: gatilho % nao aplicado', item.table_name, item.trigger_name;
    ELSIF to_regprocedure(format('public.%I()', item.function_name)) IS NULL THEN
      RAISE EXCEPTION 'funcao public.%() ausente: nao e possivel criar %', item.function_name, item.trigger_name;
    ELSE
      EXECUTE format('DROP TRIGGER IF EXISTS %I ON public.%I', item.trigger_name, item.table_name);
      EXECUTE format(
        'CREATE TRIGGER %I %s ON public.%I FOR EACH ROW EXECUTE FUNCTION public.%I()',
        item.trigger_name, item.event, item.table_name, item.function_name
      );
    END IF;
  END LOOP;
END
$$;
