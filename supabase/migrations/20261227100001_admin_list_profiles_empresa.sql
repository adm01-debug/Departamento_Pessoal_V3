-- =====================================================================
-- admin_list_profiles: filtro opcional por empresa (E069 item 7).
--
-- CAUSA: a UsuariosPage listava os usuarios da empresa ativa consultando
-- user_empresas direto pelo front (supabase.from('user_empresas')). A
-- tabela esta na TABLE_DENYLIST do gateway e o contrato de frontend
-- (audit-bridge-frontend-contract) recusa a leitura direta.
--
-- CORRECAO: a RPC admin_list_profiles passa a aceitar p_empresa_id. Quando
-- informado, retorna apenas os profiles vinculados aquela empresa. A funcao
-- ja e SECURITY DEFINER, gated por is_admin(auth.uid()) e expoe so colunas
-- de identificacao. A assinatura passa a ter p_empresa_id DEFAULT NULL
-- (quem chama sem argumento continua recebendo a lista completa).
-- =====================================================================

DROP FUNCTION IF EXISTS public.admin_list_profiles();

CREATE OR REPLACE FUNCTION public.admin_list_profiles(p_empresa_id UUID DEFAULT NULL)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  nome TEXT,
  telefone TEXT,
  cargo TEXT,
  departamento TEXT,
  role_display TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS 
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Apenas administradores podem listar usuários' USING ERRCODE = '42501';
  END IF;

  IF p_empresa_id IS NOT NULL
     AND p_empresa_id NOT IN (SELECT public.get_user_empresas(auth.uid())) THEN
    RAISE EXCEPTION 'Sem acesso a esta empresa' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT p.id, p.user_id, p.nome, p.telefone, p.cargo, p.departamento,
           COALESCE(
             (SELECT ur.role::text
              FROM public.user_roles ur
              WHERE ur.user_id = p.user_id
              ORDER BY ur.role
              LIMIT 1),
             p.role_display
           ),
           p.avatar_url, p.created_at, p.updated_at
    FROM public.profiles p
    WHERE p_empresa_id IS NULL
       OR EXISTS (
         SELECT 1
         FROM public.user_empresas ue
         WHERE ue.user_id = p.user_id
           AND ue.empresa_id = p_empresa_id
       )
    ORDER BY p.nome;
END;
;

REVOKE ALL ON FUNCTION public.admin_list_profiles(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_profiles(uuid) TO authenticated;

COMMENT ON FUNCTION public.admin_list_profiles(uuid) IS
  'Listagem admin de profiles (RLS da tabela so permite a propria linha). Verifica is_admin(auth.uid()) internamente e expoe so colunas de identificacao — govbr/cpf ficam fora. p_empresa_id opcional filtra pelos vinculos em user_empresas.';
