-- Desfazer de 20261229180000_leitor_de_servico_ve_o_superior.sql
--
-- A migration so ACRESCENTA `matricula` e `supervisor_id` em
-- `public.colaboradores_publicos` e regrava o GRANT. Nada e apagado.
--
-- Este desfazer devolve a lista de colunas anterior. Sem as duas colunas o
-- leitor de servico volta a nao conseguir montar a hierarquia -- e a E039 volta
-- ao estado em que "superior" aparece vazio em 16 de 16 pessoas. Use so se a
-- coluna passar a expor dado que nao pode sair. Idempotente, roda numa transacao.

BEGIN;

\set ON_ERROR_STOP on

-- CREATE OR REPLACE nao remove coluna (42P16 "cannot drop columns from view"),
-- entao dropa e recria; o GRANT e regravado logo abaixo.
DROP VIEW IF EXISTS public.colaboradores_publicos;

CREATE VIEW public.colaboradores_publicos
WITH (security_invoker = false, security_barrier = true) AS
SELECT c.id, c.empresa_id, c.nome_completo, c.cargo, c.departamento, c.status, c.foto_url
  FROM public.colaboradores c
 WHERE current_user IN ('postgres', 'service_role', 'supabase_admin')
    OR (current_user = 'authenticated'
        AND (c.user_id = auth.uid() OR public.pode_gerir_pessoas(c.empresa_id)));

COMMENT ON VIEW public.colaboradores_publicos IS
  'Diretorio de trabalho: id, nome, cargo, setor, situacao e foto. RH e gestor veem a empresa; os demais, a si mesmos. Nao acrescentar dado pessoal.';

REVOKE ALL ON public.colaboradores_publicos FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.colaboradores_publicos TO authenticated, service_role;

COMMIT;
