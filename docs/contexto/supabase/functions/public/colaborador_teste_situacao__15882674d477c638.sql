CREATE OR REPLACE FUNCTION public.colaborador_teste_situacao(p_id uuid, p_trabalha boolean)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_status text;
BEGIN
  IF p_trabalha IS NULL THEN
    RAISE EXCEPTION 'Diga se trabalha ou não.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.colaboradores c
     SET status = CASE WHEN p_trabalha THEN 'pendente' ELSE 'desligado' END::public.status_colaborador,
         data_desligamento = CASE WHEN p_trabalha THEN NULL ELSE COALESCE(c.data_desligamento, (now() AT TIME ZONE 'America/Sao_Paulo')::date) END
   WHERE c.id = p_id AND c.metadata ? 'teste'
  RETURNING c.status::text INTO v_status;
  IF v_status IS NULL THEN
    RAISE EXCEPTION 'Não é um colaborador de teste.' USING ERRCODE = '22023';
  END IF;
  RETURN v_status;
END
$function$
