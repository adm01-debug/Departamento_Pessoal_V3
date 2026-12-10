-- Contrato do canonical-migrations.yml: UMA coluna, UMA linha, valor 'ok'.
--
-- Afirma o ESTADO FINAL da etapa 233, pelos dois lados:
--   (a) nao sobrou nenhum par de indices com o indexdef identico em public;
--   (b) os 4 indices que as PRs #1049/#1085 queriam dropar por tratarem ASC e
--       DESC como equivalentes CONTINUAM existindo -- se algum sumir, perdemos o
--       unico indice daquela ordenacao e a correcao foi desfeita;
--   (c) os 6 indices quentes de pares desempatados por idx_scan continuam vivos.
SELECT CASE
         WHEN (
           SELECT count(*)
             FROM (
               SELECT regexp_replace(
                        pg_get_indexdef(i.indexrelid),
                        '^CREATE (UNIQUE )?INDEX [^ ]+ ON ', 'ON '
                      ) AS forma
                 FROM pg_index i
                 JOIN pg_class c ON c.oid = i.indrelid
                 JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public'
                  AND NOT i.indisprimary
                  AND NOT i.indisunique
                GROUP BY 1
               HAVING count(*) > 1
             ) AS pares
         ) <> 0
           THEN 'FALHOU: ainda existe par de indices com indexdef identico em public'
         WHEN (
           SELECT count(*)
             FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname IN (
                'idx_batidas_ponto_empresa_data',
                'idx_batidas_colab_data',
                'idx_desligamentos_data',
                'idx_folhas_empresa_competencia'
              )
         ) <> 4
           THEN 'FALHOU: indice de ordenacao unica (ASC x DESC) foi dropado por engano'
         WHEN (
           SELECT count(*)
             FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname IN (
                'idx_auditoria_logs_created_at',
                'idx_folhas_pagamento_empresa_status',
                'idx_login_attempts_email_created',
                'idx_metricas_processamento_timestamp_desc',
                'idx_registros_ponto_colab_data',
                'idx_registros_ponto_sem_batida'
              )
         ) <> 6
           THEN 'FALHOU: indice quente do par foi dropado em vez do frio'
         ELSE 'ok'
       END;
