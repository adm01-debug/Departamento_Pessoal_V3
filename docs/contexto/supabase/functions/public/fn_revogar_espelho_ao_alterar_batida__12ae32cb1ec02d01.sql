CREATE OR REPLACE FUNCTION public.fn_revogar_espelho_ao_alterar_batida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_colaborador uuid;
  v_data        date;
  v_espelho     public.ponto_espelhos_assinados%ROWTYPE;
  v_autor       uuid;
BEGIN
  v_colaborador := COALESCE(NEW.colaborador_id, OLD.colaborador_id);
  v_data        := COALESCE(NEW.data, OLD.data);

  -- Sem colaborador ou sem data nao ha competencia derivavel: nada a revogar.
  IF v_colaborador IS NULL OR v_data IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_espelho
    FROM public.ponto_espelhos_assinados e
   WHERE e.colaborador_id = v_colaborador
     AND e.revogado_em IS NULL
     AND (
           e.competencia = to_char(v_data, 'YYYY-MM')
           OR (e.competencia IS NULL AND v_data BETWEEN e.periodo_inicio AND e.periodo_fim)
         )
   ORDER BY e.created_at DESC NULLS LAST, e.id
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_autor := COALESCE(auth.uid(), v_espelho.assinado_por_user_id);

  INSERT INTO public.ponto_espelhos_revogacoes (
    espelho_id, revogado_por_user_id, motivo
  ) VALUES (
    v_espelho.id, v_autor, 'Revogacao automatica: batida da competencia alterada'
  );

  UPDATE public.ponto_espelhos_assinados
     SET revogado_em = now()
   WHERE id = v_espelho.id
     AND revogado_em IS NULL;

  RETURN NULL;
END;
$function$
