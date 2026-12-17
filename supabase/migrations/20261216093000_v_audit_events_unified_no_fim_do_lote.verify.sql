-- Sidecar de 20261216093000_v_audit_events_unified_no_fim_do_lote.sql
-- So leitura: devolve 'ok' quando o estado esta certo, zero linhas quando nao.
--
-- Duas coisas sao verificadas:
--   1. a view existe com security_invoker (o "nao vazar empresa alheia" sai
--      daqui: sem isso a view roda como dono e ignora a RLS do leitor);
--   2. ela continua juntando as 8 fontes de auditoria do contrato -- em
--      especial `ferias_audit_log`, que e a que fez a migration existir.
SELECT 'ok'
WHERE EXISTS (
  SELECT 1 FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname = 'v_audit_events_unified'
    AND c.relkind = 'v'
    AND c.reloptions IS NOT NULL
    AND 'security_invoker=true' = ANY (c.reloptions)
)
AND (
  SELECT count(DISTINCT m[1])
  FROM regexp_matches(
         pg_get_viewdef('public.v_audit_events_unified'::regclass, true),
         '''(audit_log|audit_logs|auditoria|auditoria_logs|ferias_audit_log|premiacoes_auditoria|ponto_auditoria|folha_auditoria)''',
         'g') AS m
) = 8
AND EXISTS (
  SELECT 1
  FROM pg_trigger t
  JOIN pg_class c ON c.oid = t.tgrelid
  WHERE NOT t.tgisinternal
    AND c.relname = 'ferias_audit_log'
);
