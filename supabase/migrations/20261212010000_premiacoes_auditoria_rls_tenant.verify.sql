-- Prova, ao fim do apply/verify, que a trilha de premiações deixou de ser
-- legível/gravável sem tenant.
SELECT CASE
  WHEN has_table_privilege('authenticated', 'public.premiacoes_auditoria', 'SELECT')
   AND NOT has_table_privilege('authenticated', 'public.premiacoes_auditoria', 'INSERT')
   AND NOT has_table_privilege('authenticated', 'public.premiacoes_auditoria', 'UPDATE')
   AND NOT has_table_privilege('authenticated', 'public.premiacoes_auditoria', 'DELETE')
   AND NOT has_table_privilege('anon', 'public.premiacoes_auditoria', 'SELECT')
   AND NOT has_table_privilege('anon', 'public.premiacoes_auditoria', 'INSERT')
   AND NOT has_table_privilege('anon', 'public.premiacoes_auditoria', 'DELETE')
   AND EXISTS (
         SELECT 1 FROM pg_policy
          WHERE polrelid = 'public.premiacoes_auditoria'::regclass
            AND polname = 'premiacoes_auditoria_tenant_select'
            AND pg_get_expr(polqual, polrelid) LIKE '%pertence_a_empresa%')
   AND NOT EXISTS (
         SELECT 1 FROM pg_policy
          WHERE polrelid = 'public.premiacoes_auditoria'::regclass
            AND polname = 'Usuários autenticados podem ver auditoria de premiações')
  THEN 'ok'
  ELSE 'FALHOU: premiacoes_auditoria segue legível/gravável por anon ou por qualquer usuário logado sem recorte de empresa'
END;
