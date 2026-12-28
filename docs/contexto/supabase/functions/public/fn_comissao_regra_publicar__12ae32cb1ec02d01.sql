CREATE OR REPLACE FUNCTION public.fn_comissao_regra_publicar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_desde date;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('comissao_publicar', 0));  -- antes de escolher as pessoas
  IF TG_OP = 'INSERT' OR NEW.arquivado_em IS DISTINCT FROM OLD.arquivado_em THEN
    v_desde := NEW.vigencia_inicio;
  ELSIF NEW.vigencia_fim IS DISTINCT FROM OLD.vigencia_fim THEN
    v_desde := LEAST(NEW.vigencia_fim, OLD.vigencia_fim) + 1;
  ELSE
    RETURN NULL;
  END IF;

  IF NEW.escopo = 'colaborador' THEN
    PERFORM public.comissao_publicar_percentual(NEW.colaborador_id, v_desde);
  ELSE
    PERFORM public.comissao_publicar_percentual(p.colaborador_id, v_desde)
       FROM (SELECT DISTINCT h.colaborador_id
               FROM public.colaborador_cargos_historico h JOIN public.cargos k ON k.id = NEW.cargo_id
              WHERE h.empresa_id = NEW.empresa_id
                AND (h.cargo_id = NEW.cargo_id
                     OR (h.cargo_id IS NULL AND lower(btrim(h.cargo)) = lower(btrim(k.nome))))) p;
  END IF;
  RETURN NULL;
END
$function$
