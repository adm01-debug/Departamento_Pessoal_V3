CREATE OR REPLACE FUNCTION public.profiles_congela_colunas_privilegiadas()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  BEGIN
    IF current_user <> 'service_role' THEN
      NEW.role_display := OLD.role_display;
      NEW.govbr_uid := OLD.govbr_uid;
      NEW.govbr_nivel_autenticacao := OLD.govbr_nivel_autenticacao;
      NEW.cpf_validado_govbr := OLD.cpf_validado_govbr;
      NEW.gov_br_vinculado := OLD.gov_br_vinculado;
      NEW.gov_br_nivel := OLD.gov_br_nivel;
    END IF;
    RETURN NEW;
  END;
  $function$
