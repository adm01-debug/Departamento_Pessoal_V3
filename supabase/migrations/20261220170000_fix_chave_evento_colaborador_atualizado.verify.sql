DO $verify$
DECLARE
  v_col text;
  v_fer text;
BEGIN
  SELECT p.prosrc INTO v_col FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'colaboradores_publicar_evento';
  SELECT p.prosrc INTO v_fer FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'ferias_publicar_evento';

  IF v_col IS NULL OR v_fer IS NULL THEN
    RAISE EXCEPTION 'funcoes de publicacao de eventos do DP ausentes';
  END IF;
  IF position('v_chave := NULL' in v_col) > 0 THEN
    RAISE EXCEPTION 'colaboradores_publicar_evento ainda publica colaborador.atualizado sem chave';
  END IF;
  IF position(':atualizado:' in v_col) = 0 THEN
    RAISE EXCEPTION 'colaboradores_publicar_evento sem a chave de colaborador.atualizado';
  END IF;
  IF position(':alterada:' in v_fer) = 0 THEN
    RAISE EXCEPTION 'ferias_publicar_evento sem a chave de ferias.alterada';
  END IF;
END
$verify$;
