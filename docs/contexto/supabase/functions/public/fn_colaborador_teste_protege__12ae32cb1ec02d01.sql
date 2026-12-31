CREATE OR REPLACE FUNCTION public.fn_colaborador_teste_protege()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_era boolean := TG_OP <> 'INSERT' AND COALESCE(OLD.metadata, '{}'::jsonb) ? 'teste';
  v_e boolean := TG_OP <> 'DELETE' AND COALESCE(NEW.metadata, '{}'::jsonb) ? 'teste';
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF v_era THEN
      RAISE EXCEPTION 'Colaborador de teste é desligado, nunca apagado.' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;
  IF NOT v_e AND NOT v_era THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND v_era <> v_e THEN
    RAISE EXCEPTION 'A marca de teste não entra nem sai de um cadastro que já existe.' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND auth.uid() IS NOT NULL THEN
    RAISE EXCEPTION 'Colaborador de teste só nasce por colaborador_teste_criar.' USING ERRCODE = '42501';
  END IF;
  IF NOT COALESCE(NEW.nome_completo LIKE 'TESTE %' AND NEW.tipo_contrato::text = 'representante' AND NEW.salario_base = 0
         AND NEW.cadastro_incompleto AND NEW.status::text IN ('pendente', 'desligado') AND NEW.metadata ? 'arquivado'
         AND split_part(lower(NEW.email_corporativo), '@', 1) ~ '(^|[._+-])teste([._+-]|$)'
         AND num_nonnulls(NEW.email, NEW.email_pessoal, NEW.telefone, NEW.celular, NEW.whatsapp) = 0
         AND num_nonnulls(NEW.cpf, NEW.pis_pasep, NEW.rg, NEW.bitrix_id, NEW.user_id) = 0, false) THEN
    RAISE EXCEPTION 'Colaborador de teste fica com TESTE no nome, "teste" antes do @ do e-mail, como representante, sem outro contato, sem documento, sem login e sem salário.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$function$
