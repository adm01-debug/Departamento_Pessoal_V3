-- Desfaz 20261226220000_empresas_cnae.sql.
-- Recusa se ja houver CNAE preenchido: o desfazer nao apaga dado do dono.
-- Transacao obrigatoria: a recusa (RAISE EXCEPTION) cancela tudo; sem isto o psql seguia
-- e executava os comandos seguintes. Rodar com: psql -v ON_ERROR_STOP=1 --single-transaction
\set ON_ERROR_STOP on
BEGIN;

DO $g$
BEGIN
  IF EXISTS (SELECT 1 FROM public.empresas WHERE cnae IS NOT NULL) THEN
    RAISE EXCEPTION 'desfazer recusado: public.empresas.cnae tem dado em % empresa(s)', (SELECT count(*) FROM public.empresas WHERE cnae IS NOT NULL);
  END IF;
END
$g$;
ALTER TABLE public.empresas DROP COLUMN IF EXISTS cnae;

COMMIT;
