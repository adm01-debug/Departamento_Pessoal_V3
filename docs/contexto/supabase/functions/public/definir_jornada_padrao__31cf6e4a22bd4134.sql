CREATE OR REPLACE FUNCTION public.definir_jornada_padrao(p_a_partir_de date, p_horas numeric, p_motivo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.is_admin(auth.uid())
    OR (public.has_role(auth.uid(), 'rh'::public.app_role)
        AND NOT EXISTS (SELECT 1 FROM public.empresas AS e
                         WHERE e.ativa IS NOT FALSE AND NOT public.pode_gerir_rh(e.id)))
  ) THEN
    RAISE EXCEPTION 'Só administrador ou RH de todas as empresas muda a jornada padrão.' USING ERRCODE = '42501';
  END IF;
  IF p_a_partir_de IS NULL OR p_horas IS NULL OR p_horas NOT BETWEEN 20 AND 44 THEN
    RAISE EXCEPTION 'Informe a data de início e de 20 a 44 horas por semana.' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION 'Escreva o motivo da mudança (pelo menos 10 letras).' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo, ativo)
  VALUES ('jornada_semanal', p_a_partir_de, p_horas, btrim(p_motivo), true)
  ON CONFLICT (vigencia_inicio) WHERE tipo = 'jornada_semanal'
  DO UPDATE SET valor_fixo = EXCLUDED.valor_fixo, motivo = EXCLUDED.motivo, ativo = true;
END;
$function$
