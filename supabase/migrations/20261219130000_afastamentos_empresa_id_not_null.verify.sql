DO $verify$
DECLARE
  v_nullable text;
  v_nulos int;
BEGIN
  SELECT is_nullable INTO v_nullable
    FROM information_schema.columns
   WHERE table_schema = 'public'
     AND table_name = 'afastamentos'
     AND column_name = 'empresa_id';

  IF v_nullable IS DISTINCT FROM 'NO' THEN
    RAISE EXCEPTION 'afastamentos.empresa_id deveria ser NOT NULL (achado: %)', coalesce(v_nullable, 'coluna ausente');
  END IF;

  SELECT count(*) INTO v_nulos FROM public.afastamentos WHERE empresa_id IS NULL;
  IF v_nulos > 0 THEN
    RAISE EXCEPTION '% afastamento(s) com empresa_id nulo', v_nulos;
  END IF;
END
$verify$;
