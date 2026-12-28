CREATE OR REPLACE FUNCTION public.fn_comissao_colaborador_publicar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_desde date;
BEGIN
  IF TG_OP = 'INSERT'
     OR (OLD.data_admissao IS NULL AND NEW.data_admissao IS NOT NULL)
     OR NEW.data_admissao < OLD.data_admissao THEN
    -- Vale desde a admissao, mesmo que o cadastro tenha chegado depois dela.
    v_desde := COALESCE(NEW.data_admissao, v_hoje);
  ELSIF OLD.status = 'desligado' AND NEW.status <> 'desligado' THEN
    v_desde := GREATEST(LEAST(v_hoje, OLD.data_desligamento + 1), NEW.data_admissao);
  ELSIF (NEW.cargo_id, NEW.cargo, NEW.empresa_id) IS DISTINCT FROM (OLD.cargo_id, OLD.cargo, OLD.empresa_id) THEN
    -- Venda anterior a troca fica com o percentual do cargo que a pessoa tinha.
    SELECT LEAST(v_hoje, h.desde) INTO v_desde
      FROM public.colaborador_cargos_historico h
     WHERE h.colaborador_id = NEW.id ORDER BY h.registrado_em DESC LIMIT 1;
    v_desde := GREATEST(COALESCE(v_desde, v_hoje), NEW.data_admissao);
  ELSE
    RETURN NULL;
  END IF;
  PERFORM public.comissao_publicar_percentual(NEW.id, v_desde);
  RETURN NULL;
END
$function$
