CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  -- Registro de exemplo arquivado nunca volta a ficar completo.
  IF NEW.cadastro_incompleto AND NOT COALESCE(NEW.metadata, '{}'::jsonb) ? 'arquivado'
     AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.tipo_contrato IS NOT NULL
     AND (NEW.salario_base > 0 OR NEW.tipo_contrato::text IN ('pj', 'representante')) THEN
    NEW.cadastro_incompleto := false;
    -- Quem veio da carga ja trabalha: completo e ainda pendente, assume a situacao informada nela.
    IF NEW.status = 'pendente' AND OLD.status = 'pendente'
       AND NEW.metadata ->> 'situacao_na_carga' IN ('ativo', 'ferias', 'afastado') THEN
      NEW.status := (NEW.metadata ->> 'situacao_na_carga')::public.status_colaborador;
    END IF;
  END IF;
  RETURN NEW;
END
$function$
