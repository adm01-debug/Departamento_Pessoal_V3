-- Sidecar de 20261209210000_dp_autorizacao_por_papel.sql
--
-- Contrato medido do canonical-migrations.yml: o job roda este arquivo com
-- `psql -At` e REPROVA se qualquer linha não vazia da saída for diferente de
-- 'ok' (grep -vx 'ok'), e REPROVA também se a saída for vazia. Por isso cada
-- asserção devolve UMA coluna e UMA linha, e o arquivo termina em SELECT 'ok';
-- Nunca terminar em bloco DO: saída vazia reprova.

-- 1. Nenhuma policy de tabela dp_* decide acesso por claim de JWT. Antes desta
--    migration eram 2 ('admin_full' em dp_user_roles, 'rh_readonly' em
--    dp_data_catalog) e as duas não concediam nada a ninguém.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' policy(s) de tabela dp_* ainda contem auth.jwt: '
                 || left(string_agg(tablename || '.' || policyname, ', ' ORDER BY tablename, policyname), 300)
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND tablename LIKE 'dp\_%'
   AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%auth.jwt%';

-- 2. Nenhuma view dp_* filtra por claim de JWT — inclui dp_audit_log_rh e
--    dp_data_catalog_public, as duas citadas na migration.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' view(s) dp_* ainda filtram por auth.jwt: '
                 || left(string_agg(c.relname, ', ' ORDER BY c.relname), 300)
       END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relkind = 'v'
   AND c.relname LIKE 'dp\_%'
   AND pg_get_viewdef(c.oid, true) ILIKE '%auth.jwt%';

-- 3. As 2 policies substituídas existem e decidem por dp_has_role.
SELECT CASE WHEN count(*) = 2 THEN 'ok'
            ELSE 'FALHOU: esperava 2 policies dp_* usando dp_has_role (admin_full em dp_user_roles, rh_readonly em dp_data_catalog), achei '
                 || count(*)
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND qual LIKE '%dp_has_role%'
   AND ((tablename = 'dp_user_roles' AND policyname = 'admin_full')
     OR (tablename = 'dp_data_catalog' AND policyname = 'rh_readonly'));

-- 4. As 2 views filtram por dp_has_role.
SELECT CASE WHEN count(*) = 2 THEN 'ok'
            ELSE 'FALHOU: esperava dp_audit_log_rh e dp_data_catalog_public filtrando por dp_has_role, achei '
                 || count(*)
       END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relkind = 'v'
   AND c.relname IN ('dp_audit_log_rh', 'dp_data_catalog_public')
   AND pg_get_viewdef(c.oid, true) ILIKE '%dp_has_role%';

-- 5. As policies que JÁ funcionavam continuam intactas: 'own_roles' por
--    auth.uid() e as de service_role por `true`. Se a reescrita tivesse pegado
--    largo, este número cairia.
SELECT CASE WHEN count(*) = 3 THEN 'ok'
            ELSE 'FALHOU: esperava own_roles + service_full + service_role_full intactas (3), achei ' || count(*)
       END
  FROM pg_policies
 WHERE schemaname = 'public'
   AND ((tablename = 'dp_user_roles'   AND policyname = 'own_roles'         AND qual LIKE '%auth.uid()%')
     OR (tablename = 'dp_user_roles'   AND policyname = 'service_full'      AND qual = 'true')
     OR (tablename = 'dp_data_catalog' AND policyname = 'service_role_full' AND qual = 'true'));

-- 6. dp_user_roles tem pelo menos uma linha com papel admin ativo e não
--    expirado — é o que dp_has_role('admin') lê. Sem isso as policies novas
--    também não concedem nada a ninguém.
SELECT CASE WHEN count(*) > 0 THEN 'ok'
            ELSE 'FALHOU: public.dp_user_roles nao tem nenhum admin ativo — a autorizacao dp_* continua concedendo zero linha'
       END
  FROM public.dp_user_roles
 WHERE role = 'admin'::public.dp_user_role
   AND active = true
   AND (expires_at IS NULL OR expires_at > now());

-- 7. authenticated tem EXECUTE em dp_has_role. Sem o privilégio, a avaliação da
--    policy ERRA ("permission denied for function dp_has_role") em vez de
--    autorizar — falha pior que a que esta migration corrige.
SELECT CASE WHEN has_function_privilege('authenticated', 'public.dp_has_role(public.dp_user_role)', 'EXECUTE')
            THEN 'ok'
            ELSE 'FALHOU: authenticated sem EXECUTE em public.dp_has_role(public.dp_user_role)'
       END;

-- 8. Os GRANT das 2 views continuam de pé: SELECT para authenticated e para
--    service_role nas duas (4 pares). As views não foram dropadas e recriadas,
--    então a ACL tinha de sobreviver; se algum dia alguém trocar o
--    CREATE OR REPLACE por DROP + CREATE sem repor os GRANT, o P0 de ACL de
--    views reprova e esta asserção diz por quê.
SELECT CASE WHEN count(*) = 4 THEN 'ok'
            ELSE 'FALHOU: esperava SELECT para authenticated e service_role em dp_audit_log_rh e dp_data_catalog_public (4), achei '
                 || count(*) || ': '
                 || left(coalesce(string_agg(table_name || '/' || grantee, ', ' ORDER BY table_name, grantee), '(nenhum)'), 300)
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND table_name IN ('dp_audit_log_rh', 'dp_data_catalog_public')
   AND grantee IN ('authenticated', 'service_role')
   AND privilege_type = 'SELECT';

-- 9. anon continua sem nada nas 2 views — a correção não abriu porta nova.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: anon recebeu ' || count(*) || ' privilegio(s) em dp_audit_log_rh/dp_data_catalog_public'
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND table_name IN ('dp_audit_log_rh', 'dp_data_catalog_public')
   AND grantee = 'anon';

-- 10. Nenhum hook de custom claims foi criado: a migration resolve a
--     autorização dentro do banco e não mexe em auth.*, que é configuração de
--     projeto Supabase e decisão do dono.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' funcao(oes) de custom access token hook apareceram — fora do escopo desta migration'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname IN ('public', 'auth')
   AND (p.proname ILIKE '%access_token%' OR p.proname ILIKE '%custom_claim%');

SELECT 'ok';
