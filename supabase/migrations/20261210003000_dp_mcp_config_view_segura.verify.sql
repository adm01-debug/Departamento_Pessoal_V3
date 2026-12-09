-- Sidecar de 20261210003000_dp_mcp_config_view_segura.sql
--
-- Contrato medido do canonical-migrations.yml: o job roda este arquivo com
-- `psql -At` e REPROVA se qualquer linha não vazia da saída for diferente de
-- 'ok', e REPROVA também se a saída for vazia. Logo cada asserção devolve UMA
-- coluna e UMA linha, sem bloco DO (que imprimiria rótulo e reprovaria).

-- 1. A view existe.
SELECT CASE WHEN to_regclass('public.dp_mcp_config_safe') IS NOT NULL THEN 'ok'
            ELSE 'FALHOU: view public.dp_mcp_config_safe nao existe'
       END;

-- 2. A view NÃO expõe a coluna de valor das chaves sensíveis: nenhuma linha
--    sensível sai com config_val preenchido. É a asserção central.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' chave(s) sensivel(is) saem da view com valor'
       END
  FROM public.dp_mcp_config_safe
 WHERE sensivel AND config_val IS NOT NULL;

-- 3. As 3 chaves que carregam o bearer medido em 09/12/2026 são classificadas
--    como sensíveis — inclusive auth_new_url, que embute o token no path.
--
--    A asserção interroga a REGRA, não as linhas. A versão anterior contava
--    linhas de dp_mcp_config com essas chaves, e isso reprovava qualquer banco
--    reconstruído do zero: 20260912141000 versiona dp_mcp_config como
--    estrutura (CREATE TABLE IF NOT EXISTS, linha 557) e não semeia linha
--    nenhuma, então num replay limpo a tabela tem 0 linhas e a contagem dava 0.
--    Perguntar à função cobre a intenção inteira (nenhuma das três escapa) e
--    vale nos dois mundos, com ou sem a configuração viva carregada.
SELECT CASE WHEN public.dp_mcp_config_chave_sensivel('auth_api_key')
             AND public.dp_mcp_config_chave_sensivel('auth_path_token')
             AND public.dp_mcp_config_chave_sensivel('auth_new_url')
            THEN 'ok'
            ELSE 'FALHOU: alguma das 3 chaves de credencial escapa da regra de chave sensivel ('
                 || 'auth_api_key=' || public.dp_mcp_config_chave_sensivel('auth_api_key')
                 || ', auth_path_token=' || public.dp_mcp_config_chave_sensivel('auth_path_token')
                 || ', auth_new_url=' || public.dp_mcp_config_chave_sensivel('auth_new_url') || ')'
       END;

-- 4. Chave de configuração comum continua legível: a regra não pode esconder a
--    configuração inteira (schema_version é o que o CI lê desta tabela).
SELECT CASE WHEN public.dp_mcp_config_chave_sensivel('schema_version') = false
             AND public.dp_mcp_config_chave_sensivel('auth_status') = false
            THEN 'ok'
            ELSE 'FALHOU: regra de chave sensivel esta pegando configuracao comum'
       END;

-- 5. authenticated lê a view e NÃO a tabela base.
SELECT CASE WHEN has_table_privilege('authenticated', 'public.dp_mcp_config_safe', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.dp_mcp_config', 'SELECT')
            THEN 'ok'
            ELSE 'FALHOU: privilegios invertidos — authenticated precisa ler a view e nao a tabela'
       END;

-- 6. O acesso à view depende de papel vigente em dp_user_roles, não de JWT.
SELECT CASE WHEN pg_get_viewdef('public.dp_mcp_config_safe'::regclass) LIKE '%dp_has_role%'
             AND pg_get_viewdef('public.dp_mcp_config_safe'::regclass) NOT LIKE '%auth.jwt%'
            THEN 'ok'
            ELSE 'FALHOU: a view nao decide por dp_has_role'
       END;

-- 7. RLS da tabela base segue ligada. Duas asserções separadas, porque o
--    estado vivo e o banco reconstruído divergem em UMA delas.
SELECT CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.dp_mcp_config'::regclass)
            THEN 'ok'
            ELSE 'FALHOU: RLS desligada em public.dp_mcp_config'
       END;

-- 7b. A migration não apagou configuração. 39 linhas é o que o canônico tinha
--     em 09/12/2026; 0 é o que um banco reconstruído do zero tem, porque
--     20260912141000 cria dp_mcp_config como estrutura e não semeia linha
--     nenhuma. Qualquer número entre 1 e 38 é perda parcial e reprova. Perda
--     total continua inalcançável por esta migration: ela não tem DELETE,
--     TRUNCATE nem UPDATE de linha sobre dp_mcp_config (medido no arquivo).
SELECT CASE WHEN (SELECT count(*) FROM public.dp_mcp_config) = 0
              OR (SELECT count(*) FROM public.dp_mcp_config) >= 39
            THEN 'ok'
            ELSE 'FALHOU: dp_mcp_config perdeu linha — tem '
                 || (SELECT count(*) FROM public.dp_mcp_config)
                 || ', esperado 39 (canonico) ou 0 (banco sem a configuracao carregada)'
       END;

SELECT 'ok';
