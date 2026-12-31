CREATE OR REPLACE FUNCTION public.ferias_registrar_decisao_do_rh()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF COALESCE(NEW.aprovado_gestor, false) AND NOT COALESCE(OLD.aprovado_gestor, false) THEN
    INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status, observacao)
    VALUES (NEW.id, 'gestor', auth.uid(), 'aprovado', 'Primeira etapa feita pelo RH, no lugar do gestor.');
  END IF;
  IF COALESCE(NEW.aprovado_rh, false) AND NOT COALESCE(OLD.aprovado_rh, false) THEN
    INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status)
    VALUES (NEW.id, 'rh', auth.uid(), 'aprovado');
  END IF;
  IF NEW.status = 'rejeitada' AND OLD.status IS DISTINCT FROM 'rejeitada' THEN
    INSERT INTO public.ferias_aprovacoes_log (ferias_id, nivel, aprovador_id, status)
    VALUES (NEW.id, 'rh', auth.uid(), 'rejeitado');
  END IF;
  RETURN NULL;
END
$function$
