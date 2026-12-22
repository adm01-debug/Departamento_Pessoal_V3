CREATE OR REPLACE FUNCTION public.bloquear_exclusao_ciclo_com_dependencias()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_feedbacks integer;
  v_consolidacoes integer;
  v_aprovacoes integer;
  v_validacoes integer;
  v_metas integer;
begin
  select count(*) into v_feedbacks from public.feedbacks_360 where ciclo_id = old.id;
  select count(*) into v_consolidacoes from public.feedbacks_360_consolidacoes where ciclo_id = old.id;
  select count(*) into v_aprovacoes from public.feedbacks_360_aprovacoes_gestor where ciclo_id = old.id;
  select count(*) into v_validacoes from public.feedbacks_360_validacoes_potencial where ciclo_id = old.id;
  select count(*) into v_metas from public.metas_okrs where ciclo_id = old.id;

  if (v_feedbacks + v_consolidacoes + v_aprovacoes + v_validacoes + v_metas) > 0 then
    raise exception 'ciclo_com_dependencias'
      using detail = format(
        'feedbacks=%s consolidacoes=%s aprovacoes=%s validacoes=%s metas=%s',
        v_feedbacks, v_consolidacoes, v_aprovacoes, v_validacoes, v_metas
      ),
      hint = 'Arquive o ciclo ou remova os vínculos com autorização; nada foi apagado.';
  end if;

  return old;
end;
$function$
