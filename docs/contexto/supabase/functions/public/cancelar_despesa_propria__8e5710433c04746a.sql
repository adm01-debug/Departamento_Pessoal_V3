CREATE OR REPLACE FUNCTION public.cancelar_despesa_propria(_despesa_id uuid)
 RETURNS despesas
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  _row public.despesas;
BEGIN
  UPDATE public.despesas
     SET status = 'cancelado', updated_at = now()
   WHERE id = _despesa_id
     AND status IN ('rascunho', 'pendente')
     AND public.sou_o_colaborador(colaborador_id)
  RETURNING * INTO _row;
  IF _row.id IS NULL THEN
    RAISE EXCEPTION 'Só dá para cancelar a própria despesa, e só enquanto ela está pendente.' USING ERRCODE = '22023';
  END IF;
  RETURN _row;
END
$function$
