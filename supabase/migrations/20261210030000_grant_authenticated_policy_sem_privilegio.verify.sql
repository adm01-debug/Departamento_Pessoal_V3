-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma o ESTADO FINAL da etapa 235, pelos quatro lados:
--   (a) `authenticated` LE backup_logs (a tela de saude de backup volta a ter dado);
--   (b) `authenticated` NAO escreve backup_logs -- INSERT, UPDATE e DELETE
--       continuam negados, e a policy que sobra e FOR SELECT: a imutabilidade da
--       auditoria nao depende de ninguem lembrar de nao conceder;
--   (c) `authenticated` tem exatamente SELECT, INSERT e UPDATE em
--       colaborador_lotacoes, e NAO tem DELETE;
--   (d) `anon` continua sem nenhum privilegio nas duas.
SELECT CASE
         WHEN NOT has_table_privilege('authenticated', 'public.backup_logs', 'SELECT')
           THEN 'FALHOU: authenticated nao le public.backup_logs'
         WHEN has_table_privilege('authenticated', 'public.backup_logs', 'INSERT')
           OR has_table_privilege('authenticated', 'public.backup_logs', 'UPDATE')
           OR has_table_privilege('authenticated', 'public.backup_logs', 'DELETE')
           THEN 'FALHOU: authenticated escreve na auditoria public.backup_logs'
         WHEN (
           SELECT count(*)
             FROM pg_policy p
            WHERE p.polrelid = 'public.backup_logs'::regclass
              AND p.polcmd <> 'r'
         ) <> 0
           THEN 'FALHOU: public.backup_logs voltou a ter policy que nao e FOR SELECT'
         WHEN (
           SELECT count(*)
             FROM pg_policy p
            WHERE p.polrelid = 'public.backup_logs'::regclass
              AND p.polname = 'backup_logs_tenant_select'
              AND p.polcmd = 'r'
              AND pg_get_expr(p.polqual, p.polrelid) = 'pertence_a_empresa(empresa_id)'
         ) <> 1
           THEN 'FALHOU: backup_logs_tenant_select ausente ou com predicado trocado'
         WHEN NOT (
           has_table_privilege('authenticated', 'public.colaborador_lotacoes', 'SELECT')
           AND has_table_privilege('authenticated', 'public.colaborador_lotacoes', 'INSERT')
           AND has_table_privilege('authenticated', 'public.colaborador_lotacoes', 'UPDATE')
         )
           THEN 'FALHOU: authenticated nao tem SELECT+INSERT+UPDATE em public.colaborador_lotacoes'
         WHEN has_table_privilege('authenticated', 'public.colaborador_lotacoes', 'DELETE')
           THEN 'FALHOU: authenticated ganhou DELETE em public.colaborador_lotacoes, que o front nunca usa'
         WHEN has_table_privilege('anon', 'public.backup_logs', 'SELECT')
           OR has_table_privilege('anon', 'public.colaborador_lotacoes', 'SELECT')
           THEN 'FALHOU: anon enxerga backup_logs ou colaborador_lotacoes'
         WHEN NOT (
           (SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = 'public.backup_logs'::regclass)
           AND (SELECT c.relrowsecurity FROM pg_class c WHERE c.oid = 'public.colaborador_lotacoes'::regclass)
         )
           THEN 'FALHOU: RLS desligado em backup_logs ou colaborador_lotacoes com privilegio concedido'
         ELSE 'ok'
       END;
