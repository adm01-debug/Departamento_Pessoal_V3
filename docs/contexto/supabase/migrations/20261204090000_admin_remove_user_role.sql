-- Etapa 164 do plano de QA (docs/qa/04-PLANO.md, achado UI-08): perfil de
-- acesso só podia ser CONCEDIDO. A única mutation da tela de Perfis é
-- public.admin_set_user_role; como public.user_roles está na TABLE_DENYLIST do
-- external-db-bridge, nenhum DELETE direto chega ao banco — e a RPC de remoção
-- nunca foi escrita. Tirar acesso de quem saiu exigia deploy de banco.
--
-- Irmã de admin_set_user_role (20260718230000_admin_role_management_rpc.sql):
-- mesma autorização (is_admin no banco, nunca confiando no cliente), mesma
-- auditoria, mesmo REVOKE/GRANT.
--
-- Duas guardas que a irmã não precisava, porque ali só se acrescentava papel:
--   1) admin não remove o próprio papel admin (autoexclusão acidental);
--   2) ninguém remove o último admin do sistema (lockout sem caminho de volta).
CREATE OR REPLACE FUNCTION public.admin_remove_user_role(_target_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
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
$$;

REVOKE ALL ON FUNCTION public.admin_remove_user_role(UUID, public.app_role) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_remove_user_role(UUID, public.app_role) TO authenticated;

COMMENT ON FUNCTION public.admin_remove_user_role(UUID, public.app_role) IS
  'Único caminho de remoção de papel em user_roles a partir do bridge (a tabela está na TABLE_DENYLIST). Verifica is_admin(auth.uid()) internamente e impede a remoção do próprio admin e do último admin do sistema — ver achado UI-08 do QA.';
