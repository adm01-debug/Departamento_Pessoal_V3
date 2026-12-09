-- Sidecar da 20261209140000_rubricas_catalogo_canonico.sql (RB-133):
-- reprova se sobrar rubrica global duplicada, se o índice único parcial não
-- existir, se alguma rubrica que os motores emitem continuar fora do catálogo,
-- ou se o salário-família voltar a incidir em INSS, IRRF ou FGTS.
DO $$
DECLARE
  v_dup    integer;
  v_falta  text;
  v_1010   public.rubricas_folha%ROWTYPE;
BEGIN
  SELECT count(*) INTO v_dup
  FROM (
    SELECT codigo FROM public.rubricas_folha
    WHERE empresa_id IS NULL
    GROUP BY codigo HAVING count(*) > 1
  ) d;
  IF v_dup > 0 THEN
    RAISE EXCEPTION 'verify: % código(s) de rubrica global duplicado(s)', v_dup;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename  = 'rubricas_folha'
      AND indexname  = 'ux_rubricas_folha_codigo_global'
  ) THEN
    RAISE EXCEPTION 'verify: índice único parcial ux_rubricas_folha_codigo_global ausente';
  END IF;

  SELECT string_agg(c, ', ') INTO v_falta
  FROM unnest(ARRAY['1004','1010','1050','5010','5015','5016','5017','5020','5099']) AS c
  WHERE NOT EXISTS (
    SELECT 1 FROM public.rubricas_folha r
    WHERE r.codigo = c AND r.empresa_id IS NULL
  );
  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'verify: rubrica(s) emitida(s) pelos motores fora do catálogo: %', v_falta;
  END IF;

  SELECT * INTO v_1010 FROM public.rubricas_folha
  WHERE codigo = '1010' AND empresa_id IS NULL;
  IF v_1010.id IS NULL THEN
    RAISE EXCEPTION 'verify: salário-família (1010) ausente';
  END IF;
  IF v_1010.incide_inss OR v_1010.incide_irrf OR v_1010.incide_fgts THEN
    RAISE EXCEPTION 'verify: salário-família (1010) incidindo em base (inss=%, irrf=%, fgts=%)',
      v_1010.incide_inss, v_1010.incide_irrf, v_1010.incide_fgts;
  END IF;
END $$;
