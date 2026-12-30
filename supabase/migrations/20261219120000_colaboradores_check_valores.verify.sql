DO $verify$
DECLARE
  v_falta text;
BEGIN
  SELECT string_agg(esperada, ', ') INTO v_falta
  FROM unnest(ARRAY[
    'colaboradores_salario_base_nao_negativo',
    'colaboradores_uf_duas_letras',
    'colaboradores_nome_completo_minimo'
  ]) AS esperada
  WHERE NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.colaboradores'::regclass
      AND conname = esperada
  );

  IF v_falta IS NOT NULL THEN
    RAISE EXCEPTION 'CHECK ausente em colaboradores: %', v_falta;
  END IF;

  IF EXISTS (SELECT 1 FROM public.colaboradores WHERE salario_base < 0) THEN
    RAISE EXCEPTION 'ainda existem colaboradores com salario_base negativo';
  END IF;
END
$verify$;
