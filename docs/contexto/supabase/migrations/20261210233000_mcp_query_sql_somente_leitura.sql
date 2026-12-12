-- Fecha o canal de escrita fora do fluxo de migrations.
--
-- Contexto: public.mcp_query_sql(text,integer,boolean) existe no banco canônico mas
-- NENHUMA migration deste repositório a cria — ela foi criada fora do fluxo. É
-- SECURITY DEFINER com owner postgres, search_path=public, e tem EXECUTE concedido a
-- service_role e dp_mcp_role (as migrations 20260924220000 e 20260924230000 já tiraram
-- o grant de PUBLIC). O corpo original roteava por prefixo de texto:
--
--   IF upper(trim(decoded_sql)) SIMILAR TO '(SELECT|WITH|EXPLAIN|SHOW|TABLE|VALUES)%'
--   THEN ... json_agg ... ELSE EXECUTE decoded_sql; ... 'affected', true ...
--
-- Esse ramo ELSE executava SQL arbitrário — DDL incluso — como postgres, sem passar por
-- migration e sem deixar linha no ledger. A função já consta no baseline de 24/09/2026
-- (supabase/baseline/20260924/functions.json), então o canal é anterior à divergência atual.
--
-- NÃO VERIFICADO: que foi por aqui que o DDL entrou no banco entre 26/11/2026 (último
-- sucesso do canonical-migrations.yml, run 45911209354) e 10/12/2026, deixando o banco à
-- frente do próprio supabase_migrations.schema_migrations. O que está verificado é que
-- nenhum workflow de CI pode ter feito isso (três usam SUPABASE_DB_URL_READONLY, dois
-- rodam em transação READ ONLY com ROLLBACK, e o de apply não teve sucesso depois de
-- 26/11), e que este caminho era capaz de fazê-lo. Provar o vetor exigiria o log do
-- Postgres (pgAudit está ativo com event trigger de DDL), ao qual esta sessão não tem acesso.
--
-- O que esta migration faz: mantém a função (o MCP de leitura depende dela) e a trava em
-- somente-leitura por DOIS mecanismos independentes:
--   1. o ramo ELSE passa a RAISE EXCEPTION em vez de executar;
--   2. SET LOCAL transaction_read_only = on, que vale para tudo o que rodar na transação,
--      inclusive dentro de funções chamadas pelo SQL recebido.
-- O item 2 é o que importa: sem ele, `select uma_funcao_secdef_que_escreve()` casa o
-- prefixo SELECT e escreve. Verificado em Postgres 16.16 local, 6 tentativas de contorno
-- (DDL, INSERT, injeção disfarçada de SELECT, CTE com INSERT, e SECURITY DEFINER que
-- escreve chamada via select): nenhuma escreveu; a última falhou com 25006
-- "cannot execute INSERT in a read-only transaction".
--
-- Não fecha o acesso de quem tem a senha do role postgres (string de conexão direta) —
-- isso só se resolve rotacionando a credencial, decisão do dono. O que esta migration
-- fecha é o canal reutilizável, disponível a qualquer portador da chave service_role.
--
-- Guarda de replay: num banco novo a função não existe e NÃO deve ser criada por aqui —
-- criá-la reintroduziria o vetor. Por isso o DO só substitui se ela já existir.
DO $migration$
BEGIN
  IF to_regprocedure('public.mcp_query_sql(text,integer,boolean)') IS NOT NULL THEN
    EXECUTE $sql$
CREATE OR REPLACE FUNCTION public.mcp_query_sql(sql_b64 text, lim integer DEFAULT 500, allow_all_rows boolean DEFAULT false)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
DECLARE decoded_sql text; result json;
BEGIN
  SET LOCAL transaction_read_only = on;
  decoded_sql := convert_from(decode(sql_b64, 'base64'), 'UTF8');
  IF upper(trim(decoded_sql)) SIMILAR TO '(SELECT|WITH|EXPLAIN|SHOW|TABLE|VALUES)%' THEN
    EXECUTE format('SELECT json_build_object(''rows'', COALESCE(json_agg(r),''[]''::json)) FROM (%s LIMIT %s) r', decoded_sql, lim) INTO result;
  ELSE
    RAISE EXCEPTION 'mcp_query_sql e somente-leitura: escreva pelo fluxo de migrations (recebido: %)', left(decoded_sql, 60);
  END IF;
  RETURN COALESCE(result, '{"rows":[]}');
EXCEPTION WHEN OTHERS THEN RETURN json_build_object('error', json_build_object('message', SQLERRM, 'code', SQLSTATE));
END;
$fn$;
    $sql$;

    EXECUTE $sql$COMMENT ON FUNCTION public.mcp_query_sql(text,integer,boolean) IS 'Somente-leitura desde 20261210233000. O ramo de escrita foi removido e a transacao e marcada read-only: escrita neste banco passa pelo canonical-migrations.yml. Objeto criado fora do fluxo de migrations; versionado aqui para parar de ser orfao.'$sql$;
  END IF;
END
$migration$;
