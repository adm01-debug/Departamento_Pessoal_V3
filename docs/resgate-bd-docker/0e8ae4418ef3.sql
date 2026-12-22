-- Resgatado de banco Docker orfao (esquema 0e8ae4418ef3); NAO e migration.
-- Itens: POLICY:ferias_tenant_isol
-- Origem: c2aabd2460d3/postgres

CREATE POLICY ferias_tenant_isol ON public.ferias TO authenticated USING (public.user_belongs_to_empresa(auth.uid(), empresa_id)) WITH CHECK (public.user_belongs_to_empresa(auth.uid(), empresa_id));

