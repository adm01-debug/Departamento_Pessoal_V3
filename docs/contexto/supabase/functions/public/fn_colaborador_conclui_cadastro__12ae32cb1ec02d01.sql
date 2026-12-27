CREATE OR REPLACE FUNCTION public.fn_colaborador_conclui_cadastro()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.cadastro_incompleto AND NEW.cpf IS NOT NULL AND NEW.nome_mae IS NOT NULL
     AND NEW.data_admissao IS NOT NULL AND NEW.salario_base > 0 THEN
    NEW.cadastro_incompleto := false;
  END IF;
  RETURN NEW;
END
$function$
