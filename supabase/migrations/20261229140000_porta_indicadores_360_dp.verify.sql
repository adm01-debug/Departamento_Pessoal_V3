-- Sidecar de verificacao da 20261229140000_porta_indicadores_360_dp.sql
-- Contrato do pipeline: toda linha nao-vazia e 'ok' ou 'FALHOU: <motivo>'.

SELECT CASE WHEN to_regclass('public.indicadores_360_chaves') IS NOT NULL
             AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.indicadores_360_chaves'::regclass)
            THEN 'ok' ELSE 'FALHOU: tabela de chaves sem RLS' END;

SELECT CASE WHEN NOT has_table_privilege('anon', 'public.indicadores_360_chaves', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.indicadores_360_chaves', 'SELECT')
            THEN 'ok' ELSE 'FALHOU: a tabela de chaves e legivel por anon/authenticated' END;

SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FALHOU: funcoes da porta ausentes' END
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname IN ('indicadores_360_dp', 'indicadores_360_dp_item', 'indicadores_360_dp_cadastros');

SELECT CASE WHEN bool_and(p.prosecdef) THEN 'ok' ELSE 'FALHOU: a porta nao roda como dona da tabela' END
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public' AND p.proname = 'indicadores_360_dp';

SELECT CASE WHEN has_function_privilege('anon', 'public.indicadores_360_dp(text)', 'EXECUTE')
             AND has_function_privilege('authenticated', 'public.indicadores_360_dp(text)', 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: quem chama a porta' END;

SELECT CASE WHEN NOT has_function_privilege('anon', 'public.indicadores_360_dp_item(text,text,text,date,date,numeric,text,bigint,text)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.indicadores_360_dp_cadastros(uuid,text[])', 'EXECUTE')
            THEN 'ok' ELSE 'FALHOU: funcao interna exposta a anon/authenticated' END;

SELECT CASE WHEN count(*) >= 1 THEN 'ok' ELSE 'FALHOU: a tabela de chaves nao entrou na guarda de exclusao' END
  FROM pg_trigger WHERE tgrelid = 'public.indicadores_360_chaves'::regclass AND NOT tgisinternal;
