CREATE OR REPLACE FUNCTION public.restaurar_registro_excluido(p_id bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE
  v_alvo public.registros_excluidos; r public.registros_excluidos;
  v_cols text; v_n integer := 0; v_passada integer; v_erro text; v_admin boolean;
  c_acesso CONSTANT text[] := ARRAY['user_roles','user_empresas','role_permissions','dp_user_roles',
    'permissions','permissao_perfis','permissao_recursos','controle_acesso',
    'ninebox_permissoes_homologacao','comissao_percentual_autorizados'];
BEGIN
  SELECT * INTO v_alvo FROM public.registros_excluidos WHERE id = p_id FOR UPDATE;
  v_admin := auth.uid() IS NOT NULL AND public.is_admin(auth.uid());
  IF v_alvo.id IS NULL OR auth.uid() IS NULL
     OR NOT (CASE WHEN v_alvo.empresa_id IS NULL THEN v_admin ELSE public.pode_gerir_rh(v_alvo.empresa_id) END)
     OR (v_alvo.tabela = ANY (c_acesso) AND NOT v_admin) THEN
    RAISE EXCEPTION 'Registro não encontrado ou sem permissão para restaurar' USING ERRCODE = '42501';
  END IF;
  IF v_alvo.sem_conteudo THEN
    RAISE EXCEPTION 'Credencial excluída não volta: cadastre uma nova' USING ERRCODE = 'P0001';
  END IF;
  IF v_alvo.restaurado_em IS NOT NULL THEN
    RAISE EXCEPTION 'Este registro já foi restaurado' USING ERRCODE = 'P0001';
  END IF;

  -- Alvo primeiro; depois as cascatas do lote, em até 5 passadas (pai antes de filho).
  FOR v_passada IN 0..5 LOOP
    FOR r IN
      SELECT * FROM public.registros_excluidos e
       WHERE e.restaurado_em IS NULL AND NOT e.sem_conteudo
         AND CASE WHEN v_passada = 0 THEN e.id = p_id
                  ELSE e.lote = v_alvo.lote AND e.origem ? 'cascata' AND NOT (v_alvo.origem ? 'cascata')
                   AND (v_admin OR (e.empresa_id = v_alvo.empresa_id AND e.tabela <> ALL (c_acesso))) END
       ORDER BY e.id FOR UPDATE
    LOOP
      SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) INTO v_cols
        FROM pg_attribute a
       WHERE a.attrelid = to_regclass(format('public.%I', r.tabela)) AND a.attnum > 0
         AND NOT a.attisdropped AND a.attgenerated = '' AND r.dados ? a.attname::text;
      BEGIN
        EXECUTE format('INSERT INTO public.%1$I (%2$s) OVERRIDING SYSTEM VALUE SELECT %2$s FROM jsonb_populate_record(NULL::public.%1$I, $1)', r.tabela, v_cols)
          USING r.dados;
        UPDATE public.registros_excluidos SET restaurado_em = now(), restaurado_por = auth.uid() WHERE id = r.id;
        v_n := v_n + 1;
      EXCEPTION WHEN foreign_key_violation OR unique_violation OR check_violation OR not_null_violation THEN
        IF v_passada = 0 THEN
          v_erro := CASE SQLSTATE
            WHEN '23503' THEN 'O cadastro ao qual este registro pertence também foi excluído: restaure-o primeiro'
            WHEN '23505' THEN 'Já existe um registro ativo igual a este'
            ELSE 'As regras atuais do cadastro não aceitam mais este registro' END;
          RAISE EXCEPTION '%', v_erro USING ERRCODE = 'P0001';
        END IF;
      END;
    END LOOP;
  END LOOP;
  RETURN v_n;
END $function$
