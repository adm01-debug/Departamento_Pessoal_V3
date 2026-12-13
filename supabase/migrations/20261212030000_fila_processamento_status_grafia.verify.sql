-- ok so se (a) nenhum indice de fila_processamento filtra mais 'pending' e
-- (b) o indice de fila pronta existe com a grafia canonica e o filtro de DLQ.
-- O apply nao e prova: DROP/CREATE INDEX com nome divergente nao falham.
SELECT CASE
  WHEN count(*) FILTER (WHERE indexdef ILIKE '%''pending''%') = 0
   AND count(*) FILTER (
         WHERE indexname = 'idx_fila_ready_to_process'
           AND indexdef ILIKE '%''pendente''%'
           AND indexdef ILIKE '%dlq%'
       ) = 1
  THEN 'ok'
  ELSE 'FALHOU: grafia de status dos indices de fila_processamento divergente (pending=' ||
       count(*) FILTER (WHERE indexdef ILIKE '%''pending''%')::text || ', ready_canonico=' ||
       count(*) FILTER (
         WHERE indexname = 'idx_fila_ready_to_process'
           AND indexdef ILIKE '%''pendente''%'
           AND indexdef ILIKE '%dlq%'
       )::text || ')'
END
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'fila_processamento';