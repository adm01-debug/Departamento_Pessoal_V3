CREATE OR REPLACE FUNCTION public.pode_ver_arquivo_de_pessoa(_bucket text, _nome text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(public.pode_gerir_rh(public.storage_path_empresa_id(_nome)), false)
      OR EXISTS (SELECT 1 FROM public.admissoes a
                  WHERE a.id = public.storage_path_admissao_id(_nome) AND public.pode_gerir_rh(a.empresa_id))
      -- {empresa}/{colaborador}/...
      OR EXISTS (SELECT 1 FROM public.colaboradores c
                  WHERE c.id::text = split_part(_nome, '/', 2) AND c.user_id = auth.uid())
      -- {empresa}/{ferias}.pdf: a pessoa assina o proprio aviso
      OR (_bucket = 'ferias-avisos' AND EXISTS (
            SELECT 1 FROM public.ferias f
             WHERE f.id::text = split_part(split_part(_nome, '/', 2), '.', 1) AND public.sou_o_colaborador(f.colaborador_id)))
      -- {empresa}/{medida}/... e {empresa}/{medida}.pdf
      OR (_bucket IN ('medidas-contestacoes', 'medidas-disciplinares') AND EXISTS (
            SELECT 1 FROM public.medidas_disciplinares m
             WHERE m.id::text = split_part(split_part(_nome, '/', 2), '.', 1) AND public.sou_o_colaborador(m.colaborador_id)))
      -- {empresa}/{despesa}/...: quem aprova (gestor) e quem pediu
      OR (_bucket = 'comprovantes-despesas' AND (
            EXISTS (SELECT 1 FROM public.despesas g WHERE g.id::text = split_part(_nome, '/', 2) AND public.sou_gestor_direto(g.colaborador_id))
            OR EXISTS (SELECT 1 FROM public.despesas d
                        WHERE d.id::text = split_part(_nome, '/', 2) AND public.sou_o_colaborador(d.colaborador_id))));
$function$
