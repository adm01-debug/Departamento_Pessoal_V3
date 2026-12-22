CREATE OR REPLACE FUNCTION public.calcular_provisao_mensal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Não é mais disparada: `trigger_gerar_provisao` foi removido porque
  -- folhas_pagamento é a folha da EMPRESA e não tem colaborador_id.
  -- O provisionamento por pessoa vive em `tabela public.provisionar_holerite`.
  RETURN COALESCE(NEW, OLD);
END;
$function$
