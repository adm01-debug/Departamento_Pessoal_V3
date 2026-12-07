-- Verificacao: a UNIQUE por empresa existe e nao ha duplicados sobrando.
DO $$
DECLARE
  tem_unique boolean;
  duplicadas bigint;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public'
       AND tablename = 'banco_horas_config'
       AND indexname = 'uq_banco_horas_config_empresa'
  ) INTO tem_unique;

  IF NOT tem_unique THEN
    RAISE EXCEPTION 'VALIDACAO FALHOU: indice uq_banco_horas_config_empresa nao existe';
  END IF;

  SELECT count(*) INTO duplicadas
    FROM (
      SELECT empresa_id
        FROM public.banco_horas_config
       WHERE empresa_id IS NOT NULL
       GROUP BY empresa_id
      HAVING count(*) > 1
    ) d;

  IF duplicadas > 0 THEN
    RAISE EXCEPTION 'VALIDACAO FALHOU: % empresa(s) com mais de uma configuracao', duplicadas;
  END IF;

  RAISE NOTICE 'OK: banco_horas_config tem uma configuracao por empresa';
END $$;
