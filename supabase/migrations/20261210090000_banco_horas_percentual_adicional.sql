-- Etapa 124 do QA (RN-23): com banco de horas ativo a hora extra entrava no
-- saldo 1:1 e sem natureza -- dia util (50%) e domingo/feriado (100%) viravam
-- o mesmo credito. Quem trabalhou domingo recebia o credito de quem trabalhou
-- terca, e o passivo crescia sem a majoracao devida (art. 59 par. 3 da CLT).
--
-- O saldo continua medindo TEMPO: creditar as horas ja majoradas faria a folga
-- compensada sair errada. A majoracao vale no pagamento (etapa 126), e para
-- isso o credito precisa guardar a natureza.
--
-- Aditiva e idempotente. Linhas antigas ficam com percentual_adicional NULL e
-- sao tratadas como credito legado; nao ha backfill em massa (recalcular o
-- passado mudaria saldo de funcionario).

ALTER TABLE public.banco_horas
  ADD COLUMN IF NOT EXISTS percentual_adicional numeric(5,2);

DO $$
BEGIN
  IF to_regclass('public.banco_horas') IS NULL THEN
    RAISE EXCEPTION 'banco_horas nao existe neste banco';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.banco_horas'::regclass
       AND conname = 'banco_horas_percentual_adicional_valido'
  ) THEN
    ALTER TABLE public.banco_horas
      ADD CONSTRAINT banco_horas_percentual_adicional_valido
      CHECK (percentual_adicional IS NULL OR percentual_adicional IN (50, 100));
  END IF;
END $$;

COMMENT ON COLUMN public.banco_horas.percentual_adicional IS
  'Adicional da hora creditada: 50 = dia util, 100 = domingo/feriado. NULL = credito legado (anterior a etapa 124 do QA).';

-- Idempotencia do credito automatico passa a ser por natureza: o reprocesso do
-- dia busca (colaborador, data, tipo, motivo, percentual). Parcial de proposito
-- (WHERE percentual_adicional IS NOT NULL) para nao colidir com os creditos
-- legados, que podem existir em mais de uma linha por dia.
CREATE UNIQUE INDEX IF NOT EXISTS uq_banco_horas_credito_auto_por_natureza
  ON public.banco_horas (colaborador_id, data, tipo, motivo, percentual_adicional)
  WHERE percentual_adicional IS NOT NULL;

COMMENT ON INDEX public.uq_banco_horas_credito_auto_por_natureza IS
  'Um credito automatico por natureza (50/100) por colaborador e dia; garante a idempotencia do processar-ponto.';
