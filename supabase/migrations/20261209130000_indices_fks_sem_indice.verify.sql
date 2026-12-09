-- Contrato do canonical-migrations.yml: toda linha nao-vazia da saida tem de ser
-- literalmente 'ok' (grep -vx 'ok' nas linhas 616 e 691) e a saida NAO pode ser
-- vazia (linha 684). Por isso: UMA coluna, UMA linha. Sidecar de duas ou tres
-- colunas imprime "a|b|ok" sob `psql -At` e reprova; bloco DO puro nao imprime
-- linha nenhuma e reprova por saida vazia.
--
-- Afirma o ESTADO FINAL da etapa 232: nenhuma chave estrangeira de public sem
-- indice na coluna guia, e os 31 indices _fk no lugar.
SELECT CASE
         WHEN (
           SELECT count(*)
             FROM pg_constraint c
             JOIN pg_class t ON t.oid = c.conrelid
             JOIN pg_namespace n ON n.oid = t.relnamespace
            WHERE c.contype = 'f'
              AND n.nspname = 'public'
              AND NOT EXISTS (
                SELECT 1
                  FROM pg_index i
                 WHERE i.indrelid = c.conrelid
                   AND (i.indkey::smallint[])[0:array_length(c.conkey, 1) - 1] = c.conkey
              )
         ) <> 0
           THEN 'FALHOU: ainda existe chave estrangeira de public sem indice na coluna guia'
         WHEN (
           SELECT count(*)
             FROM pg_indexes
            WHERE schemaname = 'public'
              AND indexname LIKE '%\_fk'
         ) <> 31
           THEN 'FALHOU: esperados 31 indices com sufixo _fk em public'
         ELSE 'ok'
       END;
