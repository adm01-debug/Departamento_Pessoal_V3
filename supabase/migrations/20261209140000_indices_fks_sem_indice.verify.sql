-- ok so se nenhuma FK de public com uma coluna ficou sem indice na coluna guiada
-- e nenhum indice ficou INVALID. Reexecuta a consulta da etapa 231.
SELECT CASE
  WHEN to_regclass('public.recibos_ferias') IS NULL
    THEN 'FALHOU: recibos_ferias ausente'
  WHEN EXISTS (
    SELECT 1 FROM pg_index i WHERE NOT i.indisvalid
      AND i.indexrelid::regclass::text LIKE 'idx_%_fk')
    THEN 'FALHOU: indice idx_*_fk invalido (CREATE INDEX CONCURRENTLY falhou pela metade)'
  WHEN EXISTS (
    SELECT 1 FROM pg_constraint c
    WHERE c.contype = 'f'
      AND c.connamespace = 'public'::regnamespace
      AND array_length(c.conkey, 1) = 1
      AND NOT EXISTS (
        SELECT 1 FROM pg_index i
        WHERE i.indrelid = c.conrelid AND i.indisvalid AND i.indkey[0] = c.conkey[1]))
    THEN 'FALHOU: ainda ha FK de public sem indice na coluna guiada'
  WHEN (SELECT count(*) FROM pg_indexes
         WHERE schemaname = 'public' AND indexname LIKE 'idx_%_fk') < 31
    THEN 'FALHOU: esperava ao menos 31 indices idx_*_fk'
  ELSE 'ok'
END AS veredito;
