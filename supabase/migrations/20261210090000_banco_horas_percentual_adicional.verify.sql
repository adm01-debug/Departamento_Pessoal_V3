-- Verificacao da etapa 124 do QA: a coluna de natureza existe e a idempotencia
-- por percentual esta garantida no catalogo.
DO $$
DECLARE
  tem_coluna boolean;
  tem_check boolean;
  tem_unique boolean;
  invalidos bigint;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'banco_horas'
       AND column_name = 'percentual_adicional'
  ) INTO tem_coluna;
  IF NOT tem_coluna THEN
    RAISE EXCEPTION 'VALIDACAO FALHOU: banco_horas.percentual_adicional nao existe';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.banco_horas'::regclass
       AND conname = 'banco_horas_percentual_adicional_valido'
  ) INTO tem_check;
  IF NOT tem_check THEN
    RAISE EXCEPTION 'VALIDACAO FALHOU: CHECK banco_horas_percentual_adicional_valido nao existe';
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public' AND tablename = 'banco_horas'
       AND indexname = 'uq_banco_horas_credito_auto_por_natureza'
  ) INTO tem_unique;
  IF NOT tem_unique THEN
    RAISE EXCEPTION 'VALIDACAO FALHOU: indice uq_banco_horas_credito_auto_por_natureza nao existe';
  END IF;

  SELECT count(*) INTO invalidos
    FROM public.banco_horas
   WHERE percentual_adicional IS NOT NULL
     AND percentual_adicional NOT IN (50, 100);
  IF invalidos > 0 THEN
    RAISE EXCEPTION 'VALIDACAO FALHOU: % lancamento(s) com percentual fora de 50/100', invalidos;
  END IF;

  RAISE NOTICE 'OK: banco_horas guarda a natureza do credito (50/100)';
END $$;
