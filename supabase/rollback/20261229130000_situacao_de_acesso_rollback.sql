-- Desfaz a 20261229130000: a leitura volta a trazer so quem esta com a situacao "ativo".
-- Usa DROP porque o Postgres nao tira coluna com CREATE OR REPLACE.
DROP VIEW IF EXISTS public.vw_colaboradores_completo;
CREATE VIEW public.vw_colaboradores_completo WITH (security_invoker = true) AS
SELECT c.id, c.nome_completo, c.cpf, c.email_corporativo, c.data_admissao, c.status, e.nome_fantasia AS empresa_nome,
       c.departamento AS departamento_nome, c.cargo AS cargo_nome, c.empresa_id
  FROM public.colaboradores c
  LEFT JOIN public.empresas e ON c.empresa_id = e.id
 WHERE c.status::text = 'ativo'::text;
REVOKE ALL ON public.vw_colaboradores_completo FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE, REFERENCES, TRIGGER, MAINTAIN ON public.vw_colaboradores_completo TO authenticated;
GRANT ALL ON public.vw_colaboradores_completo TO service_role;
DO $$ BEGIN IF to_regrole('dp_mcp_role') IS NOT NULL THEN GRANT SELECT ON public.vw_colaboradores_completo TO dp_mcp_role; END IF; END $$;
