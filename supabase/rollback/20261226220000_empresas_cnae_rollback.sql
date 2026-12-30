-- Desfaz 20261226220000_empresas_cnae.sql.
-- Recusa se ja houver CNAE preenchido: o desfazer nao apaga dado do dono.
DO $g$
BEGIN
  IF EXISTS (SELECT 1 FROM public.empresas WHERE cnae IS NOT NULL) THEN
    RAISE EXCEPTION 'desfazer recusado: public.empresas.cnae tem dado em % empresa(s)', (SELECT count(*) FROM public.empresas WHERE cnae IS NOT NULL);
  END IF;
END
$g$;
ALTER TABLE public.empresas DROP COLUMN IF EXISTS cnae;
