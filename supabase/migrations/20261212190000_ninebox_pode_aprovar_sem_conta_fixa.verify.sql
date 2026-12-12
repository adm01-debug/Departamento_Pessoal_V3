-- ok só se pode_aprovar_colaborador voltou ao contrato da 20261115150000:
-- guardas de gestor/empresa/anti-autoaprovação/homologação-por-tabela presentes
-- e NENHUM literal de uuid de conta pessoal no corpo. Reprova antes do apply
-- (o corpo vivo tem o literal) e passa depois. Transação read-only.
-- Asserção equivalente à 5.4 de 20261115150000_...verify.sql, que continua
-- valendo e deve ficar verde junto com esta.

SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaborador'
       AND pg_get_function_identity_arguments(p.oid) = 'p_colaborador_id uuid'
       AND p.prosecdef IS TRUE
  ) THEN 'FALHOU: pode_aprovar_colaborador(uuid) ausente ou sem SECURITY DEFINER'
  WHEN EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaborador'
       AND p.prosrc ~* '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
  ) THEN 'FALHOU: corpo ainda tem literal de uuid de conta pessoal'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'pode_aprovar_colaborador'
       AND p.prosrc LIKE '%gestor.id = alvo.supervisor_id%'
       AND p.prosrc LIKE '%gestor.empresa_id = alvo.empresa_id%'
       AND p.prosrc LIKE '%gestor.user_id = auth.uid()%'
       AND p.prosrc LIKE '%gestor.id <> alvo.id%'
       AND p.prosrc LIKE '%alvo.user_id IS DISTINCT FROM auth.uid()%'
       AND p.prosrc LIKE '%ninebox_permissoes_homologacao%'
       AND p.prosrc LIKE '%h.user_id = auth.uid()%'
       AND p.prosrc LIKE '%h.habilitado = true%'
       AND p.prosrc LIKE '%h.expira_em > now()%'
  ) THEN 'FALHOU: perdeu guarda de gestor, empresa, anti-autoaprovacao ou homologacao'
  WHEN has_function_privilege('anon', 'public.pode_aprovar_colaborador(uuid)', 'EXECUTE')
    THEN 'FALHOU: anon ganhou EXECUTE'
  WHEN NOT has_function_privilege('authenticated', 'public.pode_aprovar_colaborador(uuid)', 'EXECUTE')
    THEN 'FALHOU: authenticated perdeu EXECUTE'
  ELSE 'ok'
END;