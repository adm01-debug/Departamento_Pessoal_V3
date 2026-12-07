-- Item ponto-jorn-0271: banco_horas_config aceitava varias linhas para a mesma
-- empresa. O servico fazia read-then-write, entao duas abas abertas criavam
-- duas configuracoes e o `.maybeSingle()` do buscar passava a estourar
-- ("multiple rows returned"), derrubando a tela de banco de horas da empresa.
-- Aqui: deduplica mantendo a linha mais recente e cria a UNIQUE que o
-- `upsert(onConflict: 'empresa_id')` do app usa.
--
-- Idempotente: pode rodar mais de uma vez sem efeito colateral.

DO $$
DECLARE
  duplicadas bigint;
BEGIN
  IF to_regclass('public.banco_horas_config') IS NULL THEN
    RAISE NOTICE 'banco_horas_config nao existe neste banco; nada a fazer';
    RETURN;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'banco_horas_config' AND column_name = 'empresa_id') THEN
    RAISE NOTICE 'banco_horas_config.empresa_id nao existe neste banco; nada a fazer';
    RETURN;
  END IF;

  -- Empresa nula nao participa da UNIQUE e nao e deduplicada.
  WITH ranked AS (
    SELECT id,
           row_number() OVER (
             PARTITION BY empresa_id
             ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
           ) AS posicao
      FROM public.banco_horas_config
     WHERE empresa_id IS NOT NULL
  ), apagadas AS (
    DELETE FROM public.banco_horas_config c
     USING ranked r
     WHERE c.id = r.id
       AND r.posicao > 1
    RETURNING 1
  )
  SELECT count(*) INTO duplicadas FROM apagadas;

  IF duplicadas > 0 THEN
    RAISE NOTICE 'banco_horas_config: % linha(s) duplicada(s) removida(s)', duplicadas;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_banco_horas_config_empresa
  ON public.banco_horas_config (empresa_id);

COMMENT ON INDEX public.uq_banco_horas_config_empresa IS
  'Uma configuracao de banco de horas por empresa (upsert onConflict empresa_id).';
