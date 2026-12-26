-- Verifica 20261225130000_carga_colaboradores_bitrix.sql
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
       AND table_name = 'colaboradores' AND column_name = 'cadastro_incompleto') THEN
    RAISE EXCEPTION 'coluna cadastro_incompleto ausente';
  END IF;
  IF (SELECT count(*) FROM pg_constraint WHERE conrelid = 'public.colaboradores'::regclass
       AND conname IN ('colaboradores_obrigatorios_quando_completo', 'colaboradores_incompleto_nunca_ativo')) <> 2 THEN
    RAISE EXCEPTION 'travas do cadastro incompleto ausentes';
  END IF;
  IF has_function_privilege('authenticated', 'public.fn_importar_colaboradores_bitrix(uuid,jsonb,uuid[])', 'execute') THEN
    RAISE EXCEPTION 'carga do Bitrix nao pode ser chamada por usuario';
  END IF;
  IF (SELECT public.colaborador_contrato(jsonb_populate_record(NULL::public.colaboradores,
        '{"status":"pendente","cadastro_incompleto":true}')) ->> 'ativo') IS DISTINCT FROM 'true'
     OR (SELECT public.colaborador_contrato(jsonb_populate_record(NULL::public.colaboradores,
        '{"status":"pendente","cadastro_incompleto":false}')) ->> 'ativo') IS DISTINCT FROM 'false'
     OR (SELECT public.colaborador_contrato(jsonb_populate_record(NULL::public.colaboradores,
        '{"status":"desligado","cadastro_incompleto":true}')) ->> 'ativo') IS DISTINCT FROM 'false' THEN
    RAISE EXCEPTION 'colaborador_contrato: ativo errado para cadastro incompleto';
  END IF;
  IF has_function_privilege('authenticated', 'public.colaborador_contrato(public.colaboradores)', 'execute') THEN
    RAISE EXCEPTION 'colaborador_contrato nao pode ser chamada por usuario';
  END IF;
  RAISE NOTICE 'ok: carga do Bitrix pronta';
END
$$;
