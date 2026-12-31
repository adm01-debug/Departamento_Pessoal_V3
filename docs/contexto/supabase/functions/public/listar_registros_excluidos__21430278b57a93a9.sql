CREATE OR REPLACE FUNCTION public.listar_registros_excluidos(p_empresa_id uuid, p_tabela text DEFAULT NULL::text, p_antes_de bigint DEFAULT NULL::bigint, p_limite integer DEFAULT 50)
 RETURNS TABLE(id bigint, tabela text, registro_id text, rotulo text, excluido_em timestamp with time zone, excluido_por_nome text, em_cascata boolean, restauravel boolean, restaurado_em timestamp with time zone)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE v_admin boolean;
BEGIN
  IF auth.uid() IS NULL OR p_empresa_id IS NULL OR NOT public.pode_gerir_rh(p_empresa_id) THEN
    RAISE EXCEPTION 'Sem permissão para ver registros excluídos desta empresa' USING ERRCODE = '42501';
  END IF;
  v_admin := public.is_admin(auth.uid());
  RETURN QUERY
  SELECT r.id, r.tabela, r.registro_id,
         left(COALESCE(r.dados->>'nome_completo', r.dados->>'nome', r.dados->>'titulo',
                       r.dados->>'descricao', r.dados->>'tipo', ''), 120),
         r.excluido_em,
         COALESCE((SELECT c.nome_completo FROM public.colaboradores c WHERE c.user_id = r.excluido_por LIMIT 1)::text,
                  CASE WHEN r.excluido_por IS NULL THEN 'Rotina do sistema' ELSE 'Usuário sem colaborador vinculado' END),
         COALESCE((r.origem->>'cascata')::boolean, false),
         NOT r.sem_conteudo AND r.restaurado_em IS NULL,
         r.restaurado_em
    FROM public.registros_excluidos r
   WHERE (r.empresa_id = p_empresa_id OR (v_admin AND r.empresa_id IS NULL))
     AND (v_admin OR r.tabela NOT IN ('user_roles','user_empresas','role_permissions','dp_user_roles','permissions','permissao_perfis','permissao_recursos','controle_acesso','ninebox_permissoes_homologacao','comissao_percentual_autorizados'))
     AND (p_tabela IS NULL OR r.tabela = p_tabela)
     AND (p_antes_de IS NULL OR r.id < p_antes_de)
   ORDER BY r.id DESC
   LIMIT LEAST(GREATEST(COALESCE(p_limite, 50), 1), 100);
END $function$
