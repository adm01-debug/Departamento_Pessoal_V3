-- Sidecar da 20261207110000_holerite_distribuicoes_tentativas.
-- Roda depois da migration canonica e confirma o estado alvo.

DO $verify$
DECLARE
  v_tipo TEXT;
  v_default TEXT;
  v_nullable TEXT;
  v_idx BOOLEAN;
BEGIN
  SELECT data_type, column_default, is_nullable
    INTO v_tipo, v_default, v_nullable
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'holerite_distribuicoes'
     AND column_name = 'tentativas';

  IF v_tipo IS NULL THEN
    RAISE EXCEPTION 'coluna holerite_distribuicoes.tentativas nao foi criada';
  END IF;
  IF v_tipo <> 'integer' THEN
    RAISE EXCEPTION 'tentativas deveria ser integer, veio %', v_tipo;
  END IF;
  IF v_nullable <> 'NO' THEN
    RAISE EXCEPTION 'tentativas deveria ser NOT NULL, veio nullable=%', v_nullable;
  END IF;
  IF v_default IS NULL OR v_default NOT LIKE '%1%' THEN
    RAISE EXCEPTION 'tentativas deveria ter default 1, veio %', coalesce(v_default, '(null)');
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public' AND indexname = 'idx_holerite_dist_tentativas'
  ) INTO v_idx;
  IF NOT v_idx THEN
    RAISE EXCEPTION 'indice idx_holerite_dist_tentativas nao foi criado';
  END IF;

  -- Ninguem pode ficar com contador zerado ou negativo.
  IF EXISTS (SELECT 1 FROM public.holerite_distribuicoes WHERE tentativas < 1) THEN
    RAISE EXCEPTION 'existem linhas com tentativas < 1';
  END IF;
END
$verify$;
