CREATE OR REPLACE FUNCTION public.fn_ajuste_aprovado_vira_batida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_batida uuid;
  v_volta uuid;
BEGIN
  IF NEW.status = 'aprovada' THEN
    PERFORM public.processar_ajuste_aprovado(NEW.id);
    RETURN NULL;
  END IF;
  -- estornar desfaz o efeito: a batida do ajuste deixa de valer e a que ela corrigiu volta
  SELECT b.id, (b.device_metadata ->> 'corrige_batida')::uuid INTO v_batida, v_volta FROM public.batidas_ponto b
   WHERE b.colaborador_id = NEW.colaborador_id AND b.data = NEW.data_ponto AND b.desconsiderada_em IS NULL
     AND b.device_metadata ->> 'solicitacao_ajuste_id' = NEW.id::text;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'A batida deste ajuste foi corrigida depois. Desfaça primeiro a correção mais nova.' USING ERRCODE = '22023';
  END IF;
  PERFORM public.fn_batida_desconsiderar(v_batida, NULL, 'Ajuste estornado');
  UPDATE public.batidas_ponto SET desconsiderada_em = NULL, desconsiderada_por = NULL, substituida_por = NULL, updated_at = now()
   WHERE id = v_volta
     -- se o horario ja foi lancado de novo, a original continua so guardada: o dia nao fica com ele em dobro
     AND NOT EXISTS (SELECT 1 FROM public.batidas_ponto o JOIN public.batidas_ponto n ON n.colaborador_id = o.colaborador_id AND n.data = o.data
                      AND n.hora = o.hora AND n.tipo = o.tipo AND n.id <> o.id AND n.desconsiderada_em IS NULL WHERE o.id = v_volta);
  RETURN NULL;
END
$function$
