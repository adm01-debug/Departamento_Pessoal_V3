-- CNAE principal da empresa (codigo do catalogo public.cnae, ex.: 4929-9/01).
-- Sem FK: o campo da tela e busca no catalogo com valor livre, como o CBO de cargos.
ALTER TABLE public.empresas ADD COLUMN IF NOT EXISTS cnae text;

COMMENT ON COLUMN public.empresas.cnae IS 'CNAE principal (codigo do catalogo public.cnae)';
