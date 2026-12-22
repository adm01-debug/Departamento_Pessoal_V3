CREATE OR REPLACE FUNCTION public.admin_remove_user_role(_target_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _admins INT;
  _removido INT;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Apenas administradores podem gerenciar papéis de usuário' USING ERRCODE = '42501';
  END IF;

  IF _role = 'admin'::public.app_role THEN
    IF _target_user_id = auth.uid() THEN
      RAISE EXCEPTION 'Um administrador não pode remover o próprio perfil de administrador' USING ERRCODE = '42501';
    END IF;

    SELECT count(*) INTO _admins FROM public.user_roles WHERE role = 'admin'::public.app_role;
    IF _admins <= 1 THEN
      RAISE EXCEPTION 'O sistema precisa de pelo menos um administrador; conceda o perfil a outra pessoa antes de remover' USING ERRCODE = '42501';
    END IF;
  END IF;

  DELETE FROM public.user_roles
   WHERE user_id = _target_user_id
     AND role = _role;

  GET DIAGNOSTICS _removido = ROW_COUNT;
  IF _removido = 0 THEN
    RAISE EXCEPTION 'O usuário não possui o perfil %', _role USING ERRCODE = 'P0002';
  END IF;

  -- audit_log.acao tem CHECK (acao IN ('INSERT','UPDATE','DELETE')).
  INSERT INTO public.audit_log (tabela, registro_id, acao, user_id, dados_novos)
  VALUES ('user_roles', _target_user_id, 'DELETE', auth.uid(),
          jsonb_build_object('role', _role, 'action', 'admin_remove_user_role'));

  RETURN TRUE;
END;
$function$
