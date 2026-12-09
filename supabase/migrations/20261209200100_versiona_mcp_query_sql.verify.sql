-- Sidecar de 20261209200100_versiona_mcp_query_sql.sql
--
-- Contrato medido do canonical-migrations.yml (linha 704): o job roda este
-- arquivo com `psql -X -v ON_ERROR_STOP=1 -At -f`, SEM `-q`, e REPROVA se
-- qualquer linha não vazia do stdout for diferente de 'ok', e também se a saída
-- for vazia. Logo: somente SELECTs e comentários — um bloco DO imprimiria o
-- rótulo 'DO' no stdout e reprovaria o deploy mesmo passando.
--
-- Nenhuma asserção imprime o corpo da função: ele contém o padrão de execução
-- de SQL arbitrário e não precisa ir para o log do CI.

-- 1. Existe com a assinatura e o retorno exatos do canônico.
--    oidvectortypes(proargtypes) dá SÓ os tipos de entrada. Não usar
--    pg_get_function_identity_arguments: ela INCLUI o nome do parâmetro
--    (medido: devolve 'sql_b64 text, lim integer, allow_all_rows boolean'),
--    e a comparação reprovaria a função correta.
SELECT CASE WHEN count(*) = 1 THEN 'ok'
            ELSE 'FALHOU: mcp_query_sql(text, integer, boolean) -> json ausente ou divergente'
       END
  FROM pg_proc p
 WHERE p.pronamespace = 'public'::regnamespace
   AND p.proname = 'mcp_query_sql'
   AND pg_catalog.oidvectortypes(p.proargtypes) = 'text, integer, boolean'
   AND pg_catalog.format_type(p.prorettype, NULL) = 'json';

-- 2. SECURITY DEFINER com search_path fixado. SECURITY DEFINER sem search_path
--    fixo é escalada de privilégio: um schema no caminho de busca do chamador
--    poderia sombrear um objeto usado no corpo.
SELECT CASE WHEN count(*) = 1 THEN 'ok'
            ELSE 'FALHOU: mcp_query_sql sem SECURITY DEFINER ou sem search_path fixo'
       END
  FROM pg_proc p
 WHERE p.pronamespace = 'public'::regnamespace
   AND p.proname = 'mcp_query_sql'
   AND p.prosecdef
   AND p.proconfig IS NOT NULL
   AND EXISTS (SELECT 1 FROM unnest(p.proconfig) AS c(v) WHERE c.v LIKE 'search_path=%');

-- 3. A asserção que mais importa: NEM anon NEM authenticated podem executá-la.
--    has_function_privilege já considera a herança de PUBLIC, então isto também
--    pega o caso de o REVOKE de PUBLIC ter sido esquecido.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || string_agg(papel, ' e ')
                 || ' pode(m) executar mcp_query_sql — gateway de SQL arbitrario exposto'
       END
  FROM (SELECT 'anon' AS papel UNION ALL SELECT 'authenticated') r
  JOIN pg_proc p
    ON p.pronamespace = 'public'::regnamespace
   AND p.proname = 'mcp_query_sql'
 WHERE has_function_privilege(r.papel, p.oid, 'EXECUTE');

-- 4. PUBLIC não tem EXECUTE (checado direto na ACL, não por herança).
SELECT CASE
         WHEN NOT EXISTS (
                SELECT 1 FROM pg_proc p, unnest(coalesce(p.proacl, '{}'::aclitem[])) AS a(item)
                 WHERE p.pronamespace = 'public'::regnamespace
                   AND p.proname = 'mcp_query_sql'
                   AND a.item::text LIKE '=%'   -- entrada sem grantee = PUBLIC
              ) THEN 'ok'
         ELSE 'FALHOU: PUBLIC consta na ACL de mcp_query_sql'
       END;

-- 5. service_role continua podendo executar: sem isso o conector fica cego.
SELECT CASE WHEN count(*) = 1 THEN 'ok'
            ELSE 'FALHOU: service_role sem EXECUTE em mcp_query_sql — conector MCP para de funcionar'
       END
  FROM pg_proc p
 WHERE p.pronamespace = 'public'::regnamespace
   AND p.proname = 'mcp_query_sql'
   AND has_function_privilege('service_role', p.oid, 'EXECUTE');

-- 6. dp_mcp_role, quando o papel existe, também executa. Num banco novo o papel
--    não existe e a asserção é vacuamente verdadeira — é o mesmo guard que a
--    migration aplica, e não um afrouxamento.
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN 'ok'
         WHEN EXISTS (
                SELECT 1 FROM pg_proc p
                 WHERE p.pronamespace = 'public'::regnamespace
                   AND p.proname = 'mcp_query_sql'
                   AND has_function_privilege('dp_mcp_role', p.oid, 'EXECUTE')
              ) THEN 'ok'
         ELSE 'FALHOU: dp_mcp_role existe mas nao executa mcp_query_sql'
       END;

SELECT 'ok';
