CREATE OR REPLACE FUNCTION public.arquivar_comissao_regra(_regra_id uuid)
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
  IF r.arquivado_em IS NOT NULL THEN
    RAISE EXCEPTION 'regra ja cancelada' USING ERRCODE = '22023';
  END IF;
  IF r.vigencia_inicio < (now() AT TIME ZONE 'America/Sao_Paulo')::date THEN
    RAISE EXCEPTION 'regra que ja valeu nao pode ser cancelada: encerre' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.comissao_regras s
     WHERE s.empresa_id = r.empresa_id
       AND COALESCE(s.colaborador_id, s.cargo_id) = COALESCE(r.colaborador_id, r.cargo_id)
       AND s.arquivado_em IS NULL AND s.vigencia_inicio > r.vigencia_inicio
  ) THEN
    RAISE EXCEPTION 'cancele antes a regra mais nova' USING ERRCODE = '22023';
  END IF;

  UPDATE public.comissao_regras
     SET arquivado_em = now(), arquivado_por = auth.uid(),
         arquivado_por_email = (SELECT u.email FROM auth.users u WHERE u.id = auth.uid())
   WHERE id = _regra_id;

  -- Reabre a anterior que esta regra tinha encerrado.
  UPDATE public.comissao_regras
     SET vigencia_fim = NULL, encerrado_em = NULL, encerrado_por = NULL, encerrado_por_email = NULL,
         encerrada_por_regra_id = NULL
   WHERE encerrada_por_regra_id = _regra_id AND arquivado_em IS NULL;
END
$function$
