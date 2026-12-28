CREATE OR REPLACE FUNCTION public.notificar_backup_parado()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_semana date := date_trunc('week', CURRENT_DATE)::date;
  v_count  integer;
BEGIN
  INSERT INTO public.notificacoes (
    user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
  SELECT DISTINCT ur.user_id, a.empresa_id, 'backup_parado',
         CASE WHEN a.last_backup_at IS NULL THEN '💾 Backup do sistema nunca rodou'
              ELSE '💾 Backup sem execução há mais de 24h' END,
         CASE WHEN a.last_backup_at IS NULL
              THEN format('Não há nenhuma cópia de segurança registrada de %s.', COALESCE(a.empresa_nome, 'empresa'))
              ELSE format('O último backup de %s terminou em %s (%s h atrás). Sem backup recente não há restauração confiável.',
                          COALESCE(a.empresa_nome, 'empresa'), to_char(a.last_backup_at, 'DD/MM/YYYY HH24:MI'), a.hours_since)
         END,
         'empresa', a.empresa_id, v_semana, false
    FROM public.alert_stale_backup() a
    JOIN public.user_empresas ue ON ue.empresa_id = a.empresa_id
    JOIN public.user_roles ur ON ur.user_id = ue.user_id AND ur.role IN ('admin', 'rh')
    JOIN auth.users au ON au.id = ur.user_id  -- papel de conta que nao existe mais nao recebe aviso
   WHERE NOT EXISTS (
     SELECT 1 FROM public.notificacoes n
      WHERE n.user_id = ur.user_id AND n.tipo = 'backup_parado' AND n.entidade_id = a.empresa_id
        AND n.data_referencia >= v_semana)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Notificações de backup parado geradas: %s', v_count),
          jsonb_build_object('categoria', 'backup_parado', 'executed_at', now(), 'count', v_count));
  RETURN v_count;
EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('error', SQLERRM, jsonb_build_object('categoria', 'backup_parado', 'sqlstate', SQLSTATE));
  RAISE;
END;
$function$
