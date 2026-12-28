CREATE OR REPLACE FUNCTION public.fn_colaborador_liga_cargo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_nome text;
BEGIN
  IF NEW.cargo_id IS NOT NULL AND (TG_OP = 'INSERT' OR NEW.cargo_id IS DISTINCT FROM OLD.cargo_id) THEN
    SELECT k.nome INTO v_nome FROM public.cargos k WHERE k.id = NEW.cargo_id AND k.empresa_id = NEW.empresa_id;
    IF v_nome IS NULL THEN
      RAISE EXCEPTION 'cargo nao e desta empresa' USING ERRCODE = '23514';
    END IF;
    NEW.cargo := v_nome;
  ELSIF TG_OP = 'INSERT' OR NEW.cargo IS DISTINCT FROM OLD.cargo OR NEW.empresa_id IS DISTINCT FROM OLD.empresa_id THEN
    SELECT k.id INTO NEW.cargo_id FROM public.cargos k
     WHERE k.empresa_id = NEW.empresa_id AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(NEW.cargo));
  END IF;
  RETURN NEW;
END
$function$
