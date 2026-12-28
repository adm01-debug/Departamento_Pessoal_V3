CREATE OR REPLACE FUNCTION public.fn_arquivar_people_hub(p_empresa uuid, p_tabela text, p_linhas jsonb, p_copiado_em timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_recebidas int := jsonb_array_length(p_linhas);
  v_sem_id int;
  v_novas int;
  v_diferentes int;
BEGIN
  SELECT count(*) INTO v_sem_id FROM jsonb_array_elements(p_linhas) l WHERE NULLIF(l ->> 'id', '') IS NULL;

  INSERT INTO public.legado_people_hub (empresa_id, tabela_origem, id_origem, pessoa_origem_id, linha, copiado_em)
  SELECT p_empresa, p_tabela, l ->> 'id',
         CASE WHEN p_tabela = 'colaboradores' THEN l ->> 'id' ELSE NULLIF(l ->> 'colaborador_id', '') END,
         l, p_copiado_em
    FROM jsonb_array_elements(p_linhas) l
   WHERE NULLIF(l ->> 'id', '') IS NOT NULL
  ON CONFLICT ON CONSTRAINT legado_people_hub_origem_key DO NOTHING;
  GET DIAGNOSTICS v_novas = ROW_COUNT;

  SELECT count(*) INTO v_diferentes
    FROM jsonb_array_elements(p_linhas) l
    JOIN public.legado_people_hub a
      ON a.empresa_id = p_empresa AND a.tabela_origem = p_tabela AND a.id_origem = l ->> 'id'
   WHERE a.linha IS DISTINCT FROM l;

  RETURN jsonb_build_object('recebidas', v_recebidas, 'novas', v_novas,
                            'sem_id', v_sem_id, 'diferentes_do_arquivo', v_diferentes);
END
$function$
