DO $verify$
DECLARE
  v_fer text;
BEGIN
  SELECT p.prosrc INTO v_fer FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'ferias_publicar_evento';
  IF v_fer IS NULL THEN
    RAISE EXCEPTION 'funcao public.ferias_publicar_evento ausente';
  END IF;
  IF position('v_row.tipo' in v_fer) > 0 THEN
    RAISE EXCEPTION 'ferias_publicar_evento ainda le v_row.tipo, coluna inexistente em public.ferias';
  END IF;
  IF position(':alterada:' in v_fer) = 0 THEN
    RAISE EXCEPTION 'ferias_publicar_evento perdeu a chave de ferias.alterada';
  END IF;
END
$verify$;
