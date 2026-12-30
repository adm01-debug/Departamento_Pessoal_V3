DO $verify$
DECLARE
  v_def text;
  v_dupes int;
BEGIN
  SELECT indexdef INTO v_def
    FROM pg_indexes
   WHERE schemaname = 'public'
     AND indexname = 'ux_adiantamentos_ativos_competencia';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'indice ux_adiantamentos_ativos_competencia ausente';
  END IF;
  IF position('UNIQUE' in v_def) = 0 THEN
    RAISE EXCEPTION 'ux_adiantamentos_ativos_competencia existe mas nao e UNIQUE: %', v_def;
  END IF;
  IF position('competencia_desconto' in v_def) = 0 THEN
    RAISE EXCEPTION 'indice sem competencia_desconto na chave: %', v_def;
  END IF;
  IF position('WHERE' in upper(v_def)) = 0 THEN
    RAISE EXCEPTION 'indice deveria ser parcial (WHERE status IN ...): %', v_def;
  END IF;

  SELECT count(*) INTO v_dupes
    FROM (
      SELECT empresa_id, colaborador_id, competencia_desconto
        FROM public.adiantamentos_salariais
       WHERE status IN ('pendente', 'aprovado', 'pago')
       GROUP BY 1, 2, 3
      HAVING count(*) > 1
    ) g;
  IF v_dupes > 0 THEN
    RAISE EXCEPTION '% combinacao(oes) com duplicata ativa', v_dupes;
  END IF;
END
$verify$;
