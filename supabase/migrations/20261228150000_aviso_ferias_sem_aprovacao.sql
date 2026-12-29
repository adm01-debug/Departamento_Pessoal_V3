-- Avisa o RH dos pedidos de férias sem aprovação que afetam a folha do mês.
--
-- Sem aprovar, a folha paga o salário cheio. Todo dia útil, às 8h de Brasília, cada
-- administrador e RH da empresa recebe UM aviso por pedido cujas férias tocam o mês
-- atual ou o próximo. O aviso não se repete: só volta se a data das férias mudar.
--
-- Só insere em `notificacoes`; não aprova, não recusa e não altera férias.
-- Idempotente. Volta: supabase/rollback/20261228150000_aviso_ferias_sem_aprovacao_rollback.sql

CREATE OR REPLACE FUNCTION public.notificar_ferias_sem_aprovacao()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_hoje date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  v_inicio date := date_trunc('month', v_hoje)::date;
  v_fim date := (date_trunc('month', v_hoje) + interval '2 months' - interval '1 day')::date;
  v_count integer;
BEGIN
  INSERT INTO public.notificacoes (
    user_id, empresa_id, tipo, titulo, mensagem, entidade_tipo, entidade_id, data_referencia, lida)
  SELECT DISTINCT ur.user_id, f.empresa_id, 'ferias', 'Férias sem aprovação afetam a folha',
         format('O pedido de férias de %s, de %s a %s, ainda não foi aprovado. Sem aprovar, a folha paga o salário cheio.',
                coalesce(c.nome_completo, 'um colaborador'),
                to_char(f.data_inicio, 'DD/MM/YYYY'), to_char(f.data_fim, 'DD/MM/YYYY')),
         'ferias', f.id, f.data_inicio, false
    FROM public.ferias AS f
    JOIN public.colaboradores AS c ON c.id = f.colaborador_id
    JOIN public.user_empresas AS ue ON ue.empresa_id = f.empresa_id
    JOIN public.user_roles AS ur ON ur.user_id = ue.user_id AND ur.role IN ('admin', 'rh')
    JOIN auth.users AS au ON au.id = ur.user_id  -- papel de conta apagada não recebe aviso
   WHERE f.status IN ('solicitada', 'em_analise', 'pendente_aprovacao')
     AND f.cancelado IS NOT TRUE
     AND f.data_inicio <= v_fim AND f.data_fim >= v_inicio
     AND NOT EXISTS (
       SELECT 1 FROM public.notificacoes AS n
        WHERE n.user_id = ur.user_id AND n.tipo = 'ferias' AND n.entidade_id = f.id
          AND n.data_referencia = f.data_inicio);
  GET DIAGNOSTICS v_count = ROW_COUNT;

  INSERT INTO public.logs_sistema (nivel, mensagem, contexto)
  VALUES ('info', format('Avisos de férias sem aprovação: %s', v_count),
          jsonb_build_object('categoria', 'ferias_sem_aprovacao', 'count', v_count));
  RETURN v_count;
END;
$function$;

-- Só o agendador chama.
REVOKE ALL ON FUNCTION public.notificar_ferias_sem_aprovacao() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('notificar-ferias-sem-aprovacao', '0 11 * * 1-5', 'SELECT public.notificar_ferias_sem_aprovacao();');
