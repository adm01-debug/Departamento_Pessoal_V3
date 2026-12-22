-- Etapa 248 (HK-06): autorização de aprovação em lote.
--
-- Hoje a tela de Avaliação chama pode_aprovar_colaborador uma vez por avaliado
-- (N+1) a cada 30 s. Esta função resolve a lista inteira numa viagem.
--
-- A regra NÃO é reescrita: cada id é delegado à função individual, que segue
-- sendo a fonte única (empresa via get_user_empresas, papel gestor, vínculo
-- supervisor_id, exceção de homologação com expiração e a trava de
-- autoaprovação). Se a regra individual mudar, esta acompanha sozinha.
--
-- Sem SECURITY INVOKER: sem DEFINER a função individual também não executaria
-- as leituras de user_roles/colaboradores que precisa. Por isso o search_path
-- é fixo e a delegação garante a mesma checagem por id.
CREATE OR REPLACE FUNCTION public.pode_aprovar_colaboradores(p_colaborador_ids uuid[])
 RETURNS TABLE(colaborador_id uuid, permitido boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT DISTINCT
         solicitado.id AS colaborador_id,
         public.pode_aprovar_colaborador(solicitado.id) AS permitido
    FROM unnest(COALESCE(p_colaborador_ids, ARRAY[]::uuid[])) AS solicitado(id)
   WHERE solicitado.id IS NOT NULL
   ORDER BY 1;
$function$;

COMMENT ON FUNCTION public.pode_aprovar_colaboradores(uuid[]) IS
  'Etapa 248/HK-06: versão em lote de pode_aprovar_colaborador. Delega a cada id para não duplicar a regra de autorização.';

REVOKE ALL ON FUNCTION public.pode_aprovar_colaboradores(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pode_aprovar_colaboradores(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.pode_aprovar_colaboradores(uuid[]) TO service_role;
