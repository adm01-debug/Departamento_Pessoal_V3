-- Sidecar da 20261206050000_admin_list_pii_access.sql: reprova se a funcao nao
-- existir, nao for SECURITY DEFINER, estiver sem search_path fixo, ou se anon
-- puder executa-la. SO LEITURA.
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a
-- saida for VAZIA. Um bloco DO imprime o rotulo "DO" no stdout, que reprova o
-- deploy mesmo com todas as assercoes passando -- por isso aqui cada assercao e
-- um SELECT que emite SEMPRE exatamente uma linha de uma coluna ('ok' ou a
-- mensagem de falha), e o arquivo termina com `SELECT 'ok';`.
--
-- As 5 assercoes abaixo sao as 5 do bloco DO original, na mesma ordem. As de 2
-- a 5 valiam, no original, apenas depois de a assercao 1 ter passado (o
-- RAISE EXCEPTION interrompia o bloco); por isso elas tambem so acusam falha
-- quando a funcao EXISTE -- a ausencia e reportada uma vez, pela assercao 1, em
-- vez de produzir 5 linhas de falha pela mesma causa.
--
-- A funcao e localizada por `oidvectortypes(p.proargtypes)`, que devolve
-- exatamente a lista de tipos que o autor escreveu no original
-- ('uuid, timestamp with time zone, ...'). O original comparava com
-- pg_get_function_identity_arguments(p.oid), que inclui o NOME de cada
-- parametro ('_empresa_id uuid, _de timestamp with time zone, ...') e portanto
-- nunca podia bater com aquele literal: a assercao 1 reprovava mesmo com a
-- funcao presente e correta (medido no shadow). A lista de tipos e o que
-- identifica a RPC para o front e para o gateway, e e o que o literal do autor
-- descreve -- o literal fica intacto.

-- 1. A funcao existe com a assinatura esperada.
SELECT CASE
         WHEN EXISTS (
           SELECT 1
           FROM pg_proc p
           WHERE p.pronamespace = 'public'::regnamespace
             AND p.proname = 'admin_list_pii_access'
             AND oidvectortypes(p.proargtypes) =
                 'uuid, timestamp with time zone, timestamp with time zone, text, text, uuid, integer'
         ) THEN 'ok'
         ELSE 'verify: funcao admin_list_pii_access ausente'
       END;

-- 2. E SECURITY DEFINER. Sem isso a checagem de autorizacao da RPC rodaria com
--    os privilegios do chamador e a RLS de pii_access_logs devolveria lista
--    vazia em vez de 42501 -- "nenhum acesso" e "voce nao pode ver" sao
--    respostas diferentes para o encarregado de dados.
WITH fn AS (
  SELECT p.prosecdef, p.proconfig, p.oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'admin_list_pii_access'
    AND oidvectortypes(p.proargtypes) =
        'uuid, timestamp with time zone, timestamp with time zone, text, text, uuid, integer'
)
SELECT CASE
         WHEN count(*) FILTER (WHERE NOT prosecdef) = 0 THEN 'ok'
         ELSE 'verify: admin_list_pii_access deveria ser SECURITY DEFINER'
       END
FROM fn;

-- 3. Tem search_path fixo. SECURITY DEFINER sem SET search_path e o achado
--    secdef que o repositorio persegue desde 20260912150000.
WITH fn AS (
  SELECT p.proconfig
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'admin_list_pii_access'
    AND oidvectortypes(p.proargtypes) =
        'uuid, timestamp with time zone, timestamp with time zone, text, text, uuid, integer'
)
SELECT CASE
         WHEN count(*) FILTER (
                WHERE proconfig IS NULL
                   OR NOT EXISTS (
                        SELECT 1 FROM unnest(proconfig) AS c(v)
                        WHERE c.v LIKE 'search\_path=%'
                      )
              ) = 0 THEN 'ok'
         ELSE 'verify: admin_list_pii_access sem search_path fixo'
       END
FROM fn;

-- 4. `authenticated` TEM EXECUTE: e a role do front, e sem o GRANT a tela da
--    trilha de acesso a PII quebra com "permission denied for function".
WITH fn AS (
  SELECT p.oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'admin_list_pii_access'
    AND oidvectortypes(p.proargtypes) =
        'uuid, timestamp with time zone, timestamp with time zone, text, text, uuid, integer'
)
SELECT CASE
         WHEN count(*) FILTER (WHERE NOT has_function_privilege('authenticated', oid, 'EXECUTE')) = 0 THEN 'ok'
         ELSE 'verify: authenticated sem EXECUTE em admin_list_pii_access'
       END
FROM fn;

-- 5. `anon` NAO tem EXECUTE. A funcao le a trilha de acesso a dado pessoal; o
--    visitante sem login nao pode chama-la nem para receber 42501.
WITH fn AS (
  SELECT p.oid
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'admin_list_pii_access'
    AND oidvectortypes(p.proargtypes) =
        'uuid, timestamp with time zone, timestamp with time zone, text, text, uuid, integer'
)
SELECT CASE
         WHEN count(*) FILTER (WHERE has_function_privilege('anon', oid, 'EXECUTE')) = 0 THEN 'ok'
         ELSE 'verify: anon nao deveria executar admin_list_pii_access'
       END
FROM fn;

SELECT 'ok';
