-- Sidecar de 20261209230000_dp_mcp_config_segredo_no_vault.sql
--
-- Contrato medido do canonical-migrations.yml: o job roda este arquivo com
-- `psql -At` e REPROVA se qualquer linha não vazia da saída for diferente de
-- 'ok', e REPROVA também se a saída for vazia. Logo cada asserção devolve UMA
-- coluna e UMA linha, e o arquivo termina em SELECT 'ok';
--
-- NENHUMA asserção aqui imprime valor de config_val: um sidecar que vazasse o
-- segredo no log do CI seria pior que o problema que esta migration conserta.
-- Só comprimento, forma e contagem.

-- 1. Nenhuma linha de dp_mcp_config guarda segredo em texto claro, pela mesma
--    regra calibrada que o gatilho aplica.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: ' || count(*) || ' linha(s) com segredo em texto claro: '
                 || string_agg(config_key, ', ' ORDER BY config_key)
       END
  FROM public.dp_mcp_config
 WHERE config_val IS NOT NULL
   AND config_val NOT LIKE 'vault:%'
   AND (
         ( config_key ~* '(token|key|secret|password|bearer|credential|senha)'
           AND config_val !~ '\s'
           AND length(config_val) >= 24
           AND config_val ~ '[a-z]'
           AND config_val ~ '[A-Z0-9]' )
      OR regexp_replace(config_val, '\{vault:[a-z0-9_]+\}', '', 'g') ~ '[A-Za-z0-9]{32,}'
       );

-- 2. As duas chaves de credencial guardam ponteiro, não valor.
SELECT CASE WHEN count(*) = 2 THEN 'ok'
            ELSE 'FALHOU: esperadas 2 chaves com ponteiro vault:, encontradas ' || count(*)
       END
  FROM public.dp_mcp_config
 WHERE config_key IN ('auth_api_key', 'auth_path_token')
   AND config_val LIKE 'vault:%';

-- 3. A URL não embute mais token: ou virou molde, ou não existe.
SELECT CASE
         WHEN NOT EXISTS (SELECT 1 FROM public.dp_mcp_config WHERE config_key = 'auth_new_url')
           THEN 'ok'
         WHEN EXISTS (
                SELECT 1 FROM public.dp_mcp_config
                 WHERE config_key = 'auth_new_url'
                   AND regexp_replace(config_val, '\{vault:[a-z0-9_]+\}', '', 'g')
                       ~ '[A-Za-z0-9]{32,}'
              )
           THEN 'FALHOU: auth_new_url ainda embute sequencia de 32+ chars no path'
         ELSE 'ok'
       END;

-- 4. Os segredos continuam íntegros no Vault — a remoção não destruiu a fonte.
--    Num banco sem Vault (replay virgem) a asserção é vacuamente verdadeira.
SELECT CASE
         WHEN to_regclass('vault.decrypted_secrets') IS NULL THEN 'ok'
         WHEN (SELECT count(*) FROM vault.secrets
                WHERE name IN ('dp_mcp_api_key', 'dp_mcp_path_token')) = 2 THEN 'ok'
         ELSE 'FALHOU: o Vault nao guarda mais os 2 segredos (dp_mcp_api_key, '
              || 'dp_mcp_path_token) — o ponteiro em dp_mcp_config aponta para o vazio'
       END;

-- 5. O gatilho existe e está armado em config_val.
SELECT CASE WHEN count(*) = 1 THEN 'ok'
            ELSE 'FALHOU: gatilho dp_mcp_config_recusa_segredo_claro ausente'
       END
  FROM pg_trigger
 WHERE tgrelid = 'public.dp_mcp_config'::regclass
   AND tgname = 'dp_mcp_config_recusa_segredo_claro'
   AND NOT tgisinternal;

-- 6. O gatilho está armado no evento certo: BEFORE, em INSERT e em UPDATE, e o
--    UPDATE restrito à coluna config_val. Um gatilho que existisse só em INSERT
--    deixaria passar a troca por UPDATE, que é o caminho mais provável.
SELECT CASE
         WHEN count(*) = 1 THEN 'ok'
         ELSE 'FALHOU: gatilho dp_mcp_config_recusa_segredo_claro nao esta BEFORE INSERT OR UPDATE OF config_val'
       END
  FROM pg_trigger t
 WHERE t.tgrelid = 'public.dp_mcp_config'::regclass
   AND t.tgname = 'dp_mcp_config_recusa_segredo_claro'
   AND NOT t.tgisinternal
   AND (t.tgtype & 2) <> 0     -- BEFORE
   AND (t.tgtype & 4) <> 0     -- INSERT
   AND (t.tgtype & 16) <> 0    -- UPDATE
   AND (t.tgtype & 1) <> 0     -- FOR EACH ROW
   AND EXISTS (
         SELECT 1
           FROM unnest(t.tgattr) AS a(attnum)
           JOIN pg_attribute pa
             ON pa.attrelid = t.tgrelid AND pa.attnum = a.attnum
          WHERE pa.attname = 'config_val'
       );

-- 7. As duas regras continuam DENTRO do corpo da função: ninguém a esvaziou
--    deixando o gatilho de enfeite. A regra (a) é a conjunção nome-da-chave +
--    forma-do-valor; a regra (b) é a corrida alfanumérica fora de placeholder.
--    O comportamento foi provado adversarialmente em banco de sombra em
--    09/12/2026 (recusou segredo por nome de chave e segredo escondido em URL;
--    aceitou ponteiro vault:, molde {vault:...} e configuração curta); aqui o
--    sidecar guarda que as regras não foram removidas depois.
--    Este arquivo não exercita o gatilho porque o contrato do CI roda o sidecar
--    com `psql -At` SEM `-q`: qualquer statement que não seja SELECT imprime o
--    rótulo de comando no stdout (um bloco DO imprime 'DO') e a linha != 'ok'
--    reprova o deploy. Sidecar aqui é só SELECT, por obrigação do contrato.
SELECT CASE
         WHEN p.prosrc ~ 'token\|key\|secret\|password\|bearer\|credential\|senha'
          AND p.prosrc ~ 'length\(NEW\.config_val\) >= 24'
          AND p.prosrc ~ '\{vault:'
          AND p.prosrc ~ '\[A-Za-z0-9\]\{32,\}'
           THEN 'ok'
         ELSE 'FALHOU: a funcao do gatilho perdeu uma das duas regras calibradas'
       END
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname = 'dp_mcp_config_recusa_segredo_claro';

-- 8. anon e authenticated não têm mais privilégio nenhum nesta tabela.
SELECT CASE WHEN count(*) = 0 THEN 'ok'
            ELSE 'FALHOU: anon/authenticated ainda tem ' || count(*)
                 || ' privilegio(s) em dp_mcp_config: '
                 || string_agg(DISTINCT grantee || ':' || privilege_type, ', ')
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND table_name = 'dp_mcp_config'
   AND grantee IN ('anon', 'authenticated');

-- 9. service_role e dp_mcp_role continuam alcançando a tabela: a revogação foi
--    cirúrgica, não um apagão que cegaria o gateway.
SELECT CASE WHEN count(DISTINCT grantee) = 2 THEN 'ok'
            ELSE 'FALHOU: esperado service_role e dp_mcp_role com acesso a '
                 || 'dp_mcp_config, encontrados: '
                 || coalesce(string_agg(DISTINCT grantee, ', '), '(nenhum)')
       END
  FROM information_schema.role_table_grants
 WHERE table_schema = 'public'
   AND table_name = 'dp_mcp_config'
   AND grantee IN ('service_role', 'dp_mcp_role')
   AND privilege_type = 'SELECT';

SELECT 'ok';
