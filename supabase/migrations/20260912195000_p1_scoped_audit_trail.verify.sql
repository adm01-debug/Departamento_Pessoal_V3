-- Sidecar de verificacao da 20260912195000 (somente leitura, SELECT puro).
-- Contrato: UMA linha, UMA coluna: 'ok' ou 'FALHOU: <motivo>'.
-- Prova no catalogo: o indice por tenant/entidade da trilha unificada existe,
-- registrar_auditoria(...) existe e retorna uuid (o DROP condicionado da
-- migration so age quando a versao antiga retornava void) e get_audit_trail
-- existe com a assinatura de 7 argumentos.
SELECT CASE
  WHEN to_regclass('public.idx_audit_unified_tenant_entity_occurred') IS NULL
    THEN 'FALHOU: indice idx_audit_unified_tenant_entity_occurred ausente'
  WHEN to_regprocedure('public.registrar_auditoria(text,text,text,jsonb,jsonb,uuid)') IS NULL
    THEN 'FALHOU: public.registrar_auditoria(text,text,text,jsonb,jsonb,uuid) ausente'
  WHEN pg_get_function_result(to_regprocedure('public.registrar_auditoria(text,text,text,jsonb,jsonb,uuid)')) <> 'uuid'
    THEN 'FALHOU: registrar_auditoria nao retorna uuid'
  WHEN to_regprocedure('public.get_audit_trail(uuid,integer,timestamptz,text,text,text[],uuid)') IS NULL
    THEN 'FALHOU: public.get_audit_trail(uuid,integer,timestamptz,text,text,text[],uuid) ausente'
  ELSE 'ok'
END;
