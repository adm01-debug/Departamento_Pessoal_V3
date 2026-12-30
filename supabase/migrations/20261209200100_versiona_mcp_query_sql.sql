-- ============================================================================
-- VERSIONA mcp_query_sql — a última função órfã do canônico
--
-- Corpo copiado LITERALMENTE de pg_get_functiondef no canônico
-- frjbfeamybqsejlvmqbl, lido em 09/12/2026. Nada aqui foi reescrito ou
-- "melhorado": versionar é registrar o que existe, não mudá-lo. No canônico é
-- no-op; o ganho é banco novo, preview e DR.
--
-- Metadados medidos no canônico, todos reproduzidos abaixo:
--   assinatura ......... mcp_query_sql(text, integer, boolean) -> json
--   SECURITY DEFINER ... sim
--   volatilidade ....... VOLATILE
--   proconfig .......... search_path=public
--   proacl ............. postgres=X | service_role=X | dp_mcp_role=X
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ POR QUE ESTA FUNÇÃO ENTRA NUMA MIGRATION SEPARADA                        ║
-- ║                                                                          ║
-- ║ Ela é o gateway do conector MCP: recebe SQL em base64 e o executa como   ║
-- ║ SECURITY DEFINER. É infraestrutura de acesso, não regra de negócio, e    ║
-- ║ misturá-la com as 9 rotinas de medidas/férias/manutenção da              ║
-- ║ 20261209200000 esconderia o que ela é. Separada, qualquer revisão futura ║
-- ║ encontra o objeto sensível por si.                                       ║
-- ║                                                                          ║
-- ║ Versioná-la NÃO amplia acesso nenhum. A ACL do canônico já exclui `anon` ║
-- ║ e `authenticated`: a função não é alcançável pelo front, só por          ║
-- ║ service_role e pelo papel dedicado dp_mcp_role. Esta migration reproduz  ║
-- ║ exatamente essa ACL, e o REVOKE de PUBLIC vem antes dos GRANT para que   ║
-- ║ um banco novo nunca passe por um instante em que PUBLIC pôde executar.   ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
--
-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║ DUAS PROPRIEDADES DO CORPO QUE FICAM REGISTRADAS, não alteradas          ║
-- ║                                                                          ║
-- ║ 1. O ramo de leitura envolve a consulta em `%s LIMIT %s` por `format`,   ║
-- ║    sem parametrizar: é interpolação de texto. Isso é inerente a um       ║
-- ║    gateway que executa SQL arbitrário — o controle não está na função,   ║
-- ║    está em QUEM pode executá-la, e essa é a ACL acima.                   ║
-- ║ 2. O bloco EXCEPTION captura OTHERS e devolve o erro como JSON em vez de ║
-- ║    propagar. Consequência prática, observada nesta sessão: uma consulta  ║
-- ║    malformada pelo MCP volta com status de sucesso e um campo `error`,   ║
-- ║    então quem consome tem de olhar o campo, não o status.                ║
-- ║                                                                          ║
-- ║ Mudar qualquer das duas é decisão de dono sobre o conector, e seria      ║
-- ║ outra migration. Aqui o objetivo é só deixar de ser órfã.                ║
-- ╚══════════════════════════════════════════════════════════════════════════╝
-- ============================================================================

CREATE OR REPLACE FUNCTION public.mcp_query_sql(sql_b64 text, lim integer DEFAULT 500, allow_all_rows boolean DEFAULT false)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE decoded_sql text; result json; BEGIN decoded_sql := convert_from(decode(sql_b64, 'base64'), 'UTF8'); IF upper(trim(decoded_sql)) SIMILAR TO '(SELECT|WITH|EXPLAIN|SHOW|TABLE|VALUES)%' THEN EXECUTE format('SELECT json_build_object(''rows'', COALESCE(json_agg(r),''[]''::json)) FROM (%s LIMIT %s) r', decoded_sql, lim) INTO result; ELSE EXECUTE decoded_sql; result := json_build_object('rows', '[]'::json, 'affected', true); END IF; RETURN COALESCE(result, '{"rows":[]}'); EXCEPTION WHEN OTHERS THEN RETURN json_build_object('error', json_build_object('message', SQLERRM, 'code', SQLSTATE)); END; $function$;

COMMENT ON FUNCTION public.mcp_query_sql(text, integer, boolean) IS
  'Gateway do conector MCP: executa SQL arbitrario (base64) como SECURITY '
  'DEFINER. NAO conceder a anon nem a authenticated. Versionada em '
  '20261209200100 a partir de pg_get_functiondef do canonico.';

-- ACL: primeiro fecha, depois abre — nesta ordem, de propósito.
REVOKE ALL ON FUNCTION public.mcp_query_sql(text, integer, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.mcp_query_sql(text, integer, boolean) FROM anon;
REVOKE ALL ON FUNCTION public.mcp_query_sql(text, integer, boolean) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.mcp_query_sql(text, integer, boolean) TO service_role;

-- dp_mcp_role é papel dedicado do gateway e pode não existir num banco novo:
-- GRANT a papel inexistente aborta o lote inteiro.
DO $acl$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'dp_mcp_role') THEN
    GRANT EXECUTE ON FUNCTION public.mcp_query_sql(text, integer, boolean) TO dp_mcp_role;
  ELSE
    RAISE NOTICE 'papel dp_mcp_role ausente; GRANT pulado (banco novo).';
  END IF;
END
$acl$;
