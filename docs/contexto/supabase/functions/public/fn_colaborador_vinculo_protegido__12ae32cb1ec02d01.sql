CREATE OR REPLACE FUNCTION public.fn_colaborador_vinculo_protegido()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_quem uuid := public.quem_pediu();
  v_mudou boolean := TG_OP = 'INSERT';
BEGIN
  IF v_quem IS NULL OR COALESCE(public.is_admin(v_quem), false) THEN RETURN NEW; END IF;

  -- a ligacao automatica pelo e-mail confirmado roda com o dono e tem a propria regra, logo abaixo
  IF current_user IN ('authenticated', 'service_role')
     AND ((TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL) OR (TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id)) THEN
    RAISE EXCEPTION 'A conta é ligada ao cadastro pelo administrador, ou sozinha quando a pessoa abre o portal.' USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_mudou := (NEW.cpf, NEW.email, NEW.email_corporativo, NEW.email_pessoal) IS DISTINCT FROM (OLD.cpf, OLD.email, OLD.email_corporativo, OLD.email_pessoal);
    IF v_mudou AND (OLD.user_id IS NOT NULL OR public.sou_esta_pessoa(OLD.id)) THEN
      RAISE EXCEPTION 'O CPF e o e-mail do próprio cadastro, ou de um cadastro já ligado a uma conta, só mudam pelo administrador.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF v_mudou AND public.identidade_e_minha(NULL, NEW.cpf, ARRAY[NEW.email, NEW.email_corporativo, NEW.email_pessoal]::text[]) THEN
    RAISE EXCEPTION 'O cadastro com o seu próprio CPF ou e-mail é feito pelo administrador.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$function$
