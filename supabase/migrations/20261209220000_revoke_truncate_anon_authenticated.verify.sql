-- Sidecar de 20261209220000_revoke_truncate_anon_authenticated.sql
--
-- Contrato medido do canonical-migrations.yml: o job roda este arquivo com
-- `psql -At` e REPROVA se qualquer linha não vazia da saída for diferente de
-- 'ok' (grep -vx 'ok'), e REPROVA também se a saída for vazia. Por isso cada
-- asserção devolve UMA coluna e UMA linha, e o arquivo termina em SELECT 'ok';
-- Nunca terminar em bloco DO: saída vazia reprova.

-- 1. Nenhuma tabela ou view de public concede TRUNCATE a anon.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' objetos de public ainda dao TRUNCATE a anon: '
                 || left(string_agg(DISTINCT table_name, ', ' ORDER BY table_name), 300)
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND grantee = 'anon'
   AND privilege_type = 'TRUNCATE';

-- 2. Idem para authenticated.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' objetos de public ainda dao TRUNCATE a authenticated: '
                 || left(string_agg(DISTINCT table_name, ', ' ORDER BY table_name), 300)
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND grantee = 'authenticated'
   AND privilege_type = 'TRUNCATE';

-- 3. service_role NÃO foi colateralmente afetado: ele continua com TRUNCATE no
--    conjunto de tabelas em que o tinha. Se o REVOKE tivesse pegado largo, este
--    número cairia a zero e a manutenção pelo backend quebraria.
SELECT CASE WHEN count(DISTINCT table_name) > 0 THEN 'ok'
            ELSE 'FALHOU: service_role perdeu TRUNCATE em todas as tabelas de public — revogacao pegou largo'
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND grantee = 'service_role'
   AND privilege_type = 'TRUNCATE';

-- 4. O RLS continua habilitado em toda tabela de public. O privilégio é a
--    barreira do TRUNCATE, mas o RLS é a barreira do resto: as duas coisas têm
--    de valer ao mesmo tempo.
--    No canônico isto vale: medido em 09/12/2026, 0 de 404 tabelas sem RLS.
--    Num banco RECONSTRUÍDO pelo replay esta asserção reprova em
--    medidas_ciencia_tokens, e o motivo é instrutivo: quem liga RLS em tabela
--    nova de public é o event trigger rls_auto_enable, que é uma das funções
--    órfãs de versionamento. Sem ele versionado, banco novo nasce com tabela
--    sem RLS. A correção é a migration que versiona rls_auto_enable, não
--    afrouxar esta asserção.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' tabelas de public sem RLS: '
                 || left(string_agg(c.relname, ', ' ORDER BY c.relname), 300)
       END
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
 WHERE n.nspname = 'public'
   AND c.relkind IN ('r', 'p')
   AND NOT c.relrowsecurity;

-- 5. O default de tabela de postgres em public não concede nada a anon nem a
--    authenticated — é o que torna a correção durável em vez de pontual.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: default de postgres em public voltou a conceder a anon/authenticated: '
                 || array_to_string((SELECT d2.defaclacl FROM pg_default_acl d2
                                      WHERE d2.oid = min(d.oid)), ' | ')
       END
  FROM pg_default_acl d
  JOIN pg_roles r ON r.oid = d.defaclrole
  JOIN pg_namespace n ON n.oid = d.defaclnamespace
 WHERE r.rolname = 'postgres'
   AND n.nspname = 'public'
   AND d.defaclobjtype = 'r'
   AND EXISTS (
         SELECT 1 FROM unnest(d.defaclacl) AS a(acl)
          WHERE a.acl::text LIKE 'anon=%' OR a.acl::text LIKE 'authenticated=%'
       );

-- 6. dp_mcp_role mantém o SELECT que o gateway usa: a revogação não o alcançou.
SELECT CASE WHEN count(*) > 0 THEN 'ok'
            ELSE 'FALHOU: dp_mcp_role perdeu SELECT em public — gateway MCP fica cego'
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND grantee = 'dp_mcp_role'
   AND privilege_type = 'SELECT';

SELECT 'ok';
