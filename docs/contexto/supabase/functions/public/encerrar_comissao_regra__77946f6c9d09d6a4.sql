CREATE OR REPLACE FUNCTION public.encerrar_comissao_regra(_regra_id uuid, _fim date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  r public.comissao_regras%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.comissao_regras WHERE id = _regra_id FOR UPDATE;
  IF NOT coalesce(public.comissao_pode_ajustar(r.empresa_id), false) THEN
    RAISE EXCEPTION 'sem permissao para ajustar comissao' USING ERRCODE = '42501';
  END IF;
  IF r.arquivado_em IS NOT NULL OR r.vigencia_fim IS NOT NULL THEN
    RAISE EXCEPTION 'regra ja encerrada ou cancelada' USING ERRCODE = '22023';
  END IF;
  IF _fim IS NULL OR _fim < r.vigencia_inicio THEN
    RAISE EXCEPTION 'o fim nao pode ser anterior ao inicio da regra' USING ERRCODE = '22023';
  END IF;
  IF _fim < public.comissao_primeiro_dia_ajustavel() - 1 THEN
    RAISE EXCEPTION 'o fim nao pode ser anterior ao ultimo dia do mes passado' USING ERRCODE = '22023';
  END IF;
  UPDATE public.comissao_regras
     SET vigencia_fim = _fim, encerrado_em = now(), encerrado_por = auth.uid(),
         encerrado_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
   WHERE id = _regra_id;
END
$function$
