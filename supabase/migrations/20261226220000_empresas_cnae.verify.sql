-- Verifica 20261226220000_empresas_cnae.sql
SELECT CASE
  WHEN count(*) = 1 THEN 'ok'
  ELSE 'FALHOU: public.empresas.cnae (text, nulo permitido) nao existe'
END
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'empresas'
  AND column_name = 'cnae' AND data_type = 'text' AND is_nullable = 'YES';

SELECT CASE
  WHEN relrowsecurity THEN 'ok'
  ELSE 'FALHOU: public.empresas sem RLS'
END
FROM pg_class WHERE oid = 'public.empresas'::regclass;
