CREATE OR REPLACE FUNCTION public.colaborador_teste_criar(p_empresa uuid, p_email text, p_cargo text, p_departamento text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_email text := lower(btrim(p_email));
  v_id uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.empresas e WHERE e.id = p_empresa) THEN
    RAISE EXCEPTION 'Empresa não encontrada.' USING ERRCODE = '22023';
  END IF;
  IF COALESCE(v_email, '') = '' OR COALESCE(btrim(p_cargo), '') = '' OR COALESCE(btrim(p_departamento), '') = '' THEN
    RAISE EXCEPTION 'Informe e-mail, cargo e departamento.' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('colaborador_teste:' || v_email));
  SELECT c.id INTO v_id FROM public.colaboradores c WHERE c.empresa_id = p_empresa AND c.metadata ? 'teste' AND lower(c.email_corporativo) = v_email;
  IF v_id IS NOT NULL THEN
    RETURN v_id;
  END IF;
  IF EXISTS (SELECT 1 FROM public.colaboradores c WHERE v_email IN (lower(btrim(c.email_corporativo)), lower(btrim(c.email)))) THEN
    RAISE EXCEPTION 'Este e-mail é de uma pessoa cadastrada.' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.colaboradores (empresa_id, nome_completo, cargo, cargo_id, departamento, salario_base, tipo_contrato, data_admissao,
                                    status, cadastro_incompleto, usa_sistema, email_corporativo, metadata)
  VALUES (p_empresa, 'TESTE ' || split_part(v_email, '@', 1), btrim(p_cargo),
          (SELECT k.id FROM public.cargos k WHERE k.empresa_id = p_empresa AND k.ativo AND lower(btrim(k.nome)) = lower(btrim(p_cargo)) LIMIT 1),
          btrim(p_departamento), 0, 'representante', (now() AT TIME ZONE 'America/Sao_Paulo')::date,
          'pendente', true, true, v_email,
          -- "arquivado" ja tira da lista de pendencias do RH e do aviso da semana
          jsonb_build_object('teste', true, 'arquivado', 'colaborador de teste'))
  RETURNING id INTO v_id;
  RETURN v_id;
END
$function$
