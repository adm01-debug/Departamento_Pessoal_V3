CREATE OR REPLACE FUNCTION public.colaboradores_visiveis()
 RETURNS SETOF colaboradores
 LANGUAGE sql
 STABLE SECURITY DEFINER ROWS 200
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  -- Integracao (service_role), rotina do banco, RH da empresa ou a propria pessoa: inteiro.
  SELECT c.* FROM public.colaboradores c
   WHERE auth.role() = 'service_role'
      OR (auth.role() IS NULL AND session_user IN ('postgres', 'supabase_admin'))
      OR c.user_id = auth.uid()
      OR public.pode_gerir_rh(c.empresa_id)
  UNION ALL
  SELECT (jsonb_populate_record(NULL::public.colaboradores, jsonb_build_object(
            'id', c.id, 'empresa_id', c.empresa_id, 'user_id', c.user_id,
            'nome_completo', c.nome_completo, 'nome_social', c.nome_social, 'foto_url', c.foto_url,
            'matricula', c.matricula, 'email_corporativo', c.email_corporativo, 'status', CASE WHEN c.status::text IN ('ferias', 'afastado') THEN 'ausente' ELSE c.status::text END,
            'cargo', c.cargo, 'cargo_id', c.cargo_id, 'departamento', c.departamento,
            'supervisor_id', c.supervisor_id, 'gestor_ferias_id', c.gestor_ferias_id, 'time_id', c.time_id,
            'unidade', c.unidade, 'local_trabalho', c.local_trabalho, 'local_trabalho_id', c.local_trabalho_id,
            'data_admissao', c.data_admissao, 'data_desligamento', c.data_desligamento,
            'jornada_id', c.jornada_id, 'jornada_semanal', c.jornada_semanal,
            'jornada_horas_mensais', c.jornada_horas_mensais, 'horario_entrada', c.horario_entrada,
            'horario_saida', c.horario_saida, 'intervalo_minutos', c.intervalo_minutos,
            'created_at', c.created_at, 'updated_at', c.updated_at, 'version', c.version))).*
    FROM public.colaboradores c
   WHERE auth.role() = 'authenticated'
     AND c.user_id IS DISTINCT FROM auth.uid()
     AND public.sou_gestor_direto(c.id)
     AND NOT public.pode_gerir_rh(c.empresa_id);
$function$
