-- ok so se sobrou exatamente uma constraint UNIQUE sobre (colaborador_id, data) em
-- registros_ponto, ela e valida e cobre as duas colunas na ordem esperada.
SELECT CASE
  WHEN (SELECT count(*) FROM pg_constraint
        WHERE conrelid = 'public.registros_ponto'::regclass
          AND contype = 'u'
          AND conkey = (
            SELECT array_agg(a.attnum ORDER BY a.attnum)
            FROM pg_attribute a
            WHERE a.attrelid = 'public.registros_ponto'::regclass
              AND a.attname IN ('colaborador_id', 'data')
          )) <> 1
    THEN 'FALHOU: registros_ponto nao ficou com exatamente uma UNIQUE (colaborador_id, data)'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.registros_ponto'::regclass
      AND conname = 'registros_ponto_colaborador_data_uq')
    THEN 'FALHOU: a UNIQUE que deveria ficar sumiu'
  ELSE 'ok'
END AS veredito;
