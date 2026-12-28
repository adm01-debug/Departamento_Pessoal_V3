-- Desfaz a 20261227182000: volta a regra anterior e retira os gatilhos.
DROP TRIGGER IF EXISTS trg_despesa_decisao_protegida ON public.despesas;
DROP TRIGGER IF EXISTS trg_hora_extra_decisao_protegida ON public.solicitacoes_hora_extra;
DROP TRIGGER IF EXISTS trg_banco_horas_pessoa_da_empresa ON public.banco_horas;
DROP FUNCTION IF EXISTS public.fn_despesa_decisao_protegida();
DROP FUNCTION IF EXISTS public.fn_hora_extra_decisao_protegida();
DROP FUNCTION IF EXISTS public.fn_banco_horas_pessoa_da_empresa();
CREATE OR REPLACE FUNCTION public.pode_decidir_ajuste_ponto(_empresa_id uuid, _colaborador_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(public.pode_gerir_rh(_empresa_id), false)
      OR (COALESCE(public.pode_gerir_pessoas(_empresa_id), false)
          AND NOT COALESCE(public.sou_o_colaborador(_colaborador_id), false)
          -- cadastro ainda nao ligado ao login: reconhece pelo e-mail
          AND NOT EXISTS (SELECT 1 FROM public.colaboradores c JOIN auth.users u ON u.id = auth.uid()
                           WHERE c.id = _colaborador_id AND lower(btrim(u.email)) IN (lower(btrim(c.email)), lower(btrim(c.email_corporativo)))));
$function$
;
