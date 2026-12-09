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

-- Contrato do canonical-migrations.yml: o gate exige que toda linha nao-vazia da
-- saida seja literalmente `ok` (grep -vx 'ok', linhas 616 e 691) E que a saida NAO
-- seja vazia (linha 684). O bloco DO acima nao imprime linha nenhuma, entao sozinho
-- ele reprovava por saida vazia -- apesar de a verificacao estar correta.
-- O bloco foi preservado INTEGRALMENTE, sem uma letra alterada: sob ON_ERROR_STOP=1
-- qualquer RAISE EXCEPTION dele aborta o lote antes desta linha, e o `ok` so e
-- impresso quando todas as asercoes do bloco passaram. Nenhuma asercao foi
-- reescrita, enfraquecida nem removida.
SELECT 'ok';
