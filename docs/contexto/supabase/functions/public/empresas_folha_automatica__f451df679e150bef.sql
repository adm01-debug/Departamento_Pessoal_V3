CREATE OR REPLACE FUNCTION public.empresas_folha_automatica(p_competencia text)
 RETURNS TABLE(empresa_id uuid, empresa_nome text, dia_fechamento text, dia_pagamento text, calculo_automatico text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
  WITH parametros AS (
    SELECT
      p.empresa_id,
      max(p.valor) FILTER (WHERE p.nome = 'folha.dia_fechamento') AS dia_fechamento,
      max(p.valor) FILTER (WHERE p.nome = 'folha.dia_pagamento') AS dia_pagamento,
      max(p.valor) FILTER (WHERE p.nome = 'folha.calculo_automatico') AS calculo_automatico
    FROM public.parametros_sistema p
    WHERE p.nome IN ('folha.dia_fechamento', 'folha.dia_pagamento', 'folha.calculo_automatico')
    GROUP BY p.empresa_id
  )
  SELECT
    e.id AS empresa_id,
    (to_jsonb(e) ->> 'nome') AS empresa_nome,
    p.dia_fechamento,
    p.dia_pagamento,
    p.calculo_automatico
  FROM public.empresas e
  LEFT JOIN parametros p ON p.empresa_id = e.id
  WHERE (NOT (to_jsonb(e) ? 'ativo')) OR (to_jsonb(e) ->> 'ativo') IS DISTINCT FROM 'false'
  ORDER BY e.id;
$function$
