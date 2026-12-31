CREATE OR REPLACE FUNCTION public.fn_despesa_propria_so_comprovante()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_livres text[] := ARRAY['comprovante_url', 'updated_at'];
BEGIN
  -- o cancelamento passa por cancelar_despesa_propria, que roda com o dono
  IF current_user <> 'authenticated' AND OLD.status IN ('rascunho', 'pendente') AND NEW.status = 'cancelado' THEN
    v_livres := v_livres || ARRAY['status'];
  END IF;
  IF auth.role() = 'authenticated' AND NOT (COALESCE(public.pode_gerir_rh(OLD.empresa_id), false) OR COALESCE(public.sou_gestor_direto(OLD.colaborador_id), false))
     AND to_jsonb(NEW) - v_livres IS DISTINCT FROM to_jsonb(OLD) - v_livres THEN
    RAISE EXCEPTION 'na propria despesa so o comprovante muda' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
