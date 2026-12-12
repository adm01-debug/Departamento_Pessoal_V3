-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma o ESTADO FINAL da etapa 234, pelos tres lados:
--   (a) nenhum dos 12 indices comuns duplicados de UNIQUE sobrou;
--   (b) os 12 indices UNIQUE que ficam no lugar deles CONTINUAM existindo -- se
--       algum sumir, a tabela perdeu o indice inteiro, nao so a copia;
--   (c) nao existe, em public, nenhum OUTRO indice comum com chave identica a de
--       um UNIQUE da mesma tabela, com a unica excecao documentada no cabecalho
--       da migration (idx_registros_ponto_colab_data, fixado pelo sidecar da
--       20261209130100 como o lado que fica do seu par).
--
-- SIMULADO CONTRA O CANONICO EM 09/12/2026, antes do apply: a clausula (a)
-- reprova (os 11 existem), a (b) ja devolve 11 e a (c) devolve 1 -- a sobra e
-- idx_registros_ponto_colaborador_data, que a 20261209130100 dropa ANTES desta
-- no mesmo lote. Depois do lote a (c) vai a 0 e o sidecar devolve 'ok'. Ou
-- seja: o contrato discrimina, nao e tautologia.
SELECT CASE
         WHEN (
           SELECT count(*)
             FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname IN (
                'idx_blocked_ips_ip',
                'idx_dados_estrangeiro_colaborador_id',
                'idx_deficiencias_colaborador_id',
                'idx_ip_whitelist_ip',
                'idx_login_rate_limits_identifier',
                'idx_pcs_fatores_plano',
                'idx_pcs_grades_plano',
                'idx_user_mfa_user',
                'idx_user_sessions_token',
                'idx_verification_tokens_token',
                'idx_webauthn_credentials_credential_id',
                'idx_banco_horas_config_empresa_id'
              )
         ) <> 0
           THEN 'FALHOU: indice comum duplicado de UNIQUE ainda existe em public'
         WHEN (
           SELECT count(*)
             FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname IN (
                'blocked_ips_ip_address_key',
                'dados_estrangeiro_colaborador_id_key',
                'deficiencias_colaborador_id_key',
                'ip_whitelist_ip_address_key',
                'login_rate_limits_identifier_identifier_type_key',
                'pcs_fatores_plano_id_ordem_key',
                'pcs_grades_plano_id_ordem_key',
                'user_mfa_user_id_key',
                'user_sessions_session_token_key',
                'verification_tokens_token_key',
                'webauthn_credentials_credential_id_key',
                'uq_banco_horas_config_empresa'
              )
         ) <> 12
           THEN 'FALHOU: indice UNIQUE que deveria ficar no lugar do comum nao existe'
         WHEN (
           SELECT count(*)
             FROM pg_index ic
             JOIN pg_class cc ON cc.oid = ic.indexrelid
             JOIN pg_class tc ON tc.oid = ic.indrelid
             JOIN pg_namespace n ON n.oid = tc.relnamespace
            WHERE n.nspname = 'public'
              AND tc.relkind = 'r'
              AND ic.indisvalid
              AND NOT ic.indisunique
              AND NOT ic.indisprimary
              AND cc.relname <> 'idx_registros_ponto_colab_data'
              AND EXISTS (
                SELECT 1
                  FROM pg_index iu
                  JOIN pg_class cu ON cu.oid = iu.indexrelid
                 WHERE iu.indrelid = ic.indrelid
                   AND iu.indisunique
                   AND iu.indisvalid
                   AND regexp_replace(
                         pg_get_indexdef(iu.indexrelid),
                         '^CREATE (UNIQUE )?INDEX [a-zA-Z0-9_]+ ON ', ''
                       ) = regexp_replace(
                         pg_get_indexdef(ic.indexrelid),
                         '^CREATE (UNIQUE )?INDEX [a-zA-Z0-9_]+ ON ', ''
                       )
              )
         ) <> 0
           THEN 'FALHOU: sobrou indice comum com chave identica a de um UNIQUE em public'
         ELSE 'ok'
       END;
