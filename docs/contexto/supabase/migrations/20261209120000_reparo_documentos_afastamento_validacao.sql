-- Reparo de ledger: a migration 20260728172754 (documentos_afastamento.validado /
-- metadados) esta REGISTRADA em supabase_migrations.schema_migrations, mas o DDL
-- dela nao existe no banco canonico - conferido em 09/12/2026 com
-- information_schema.columns (a tabela tem so as 7 colunas originais) e com
-- pg_proc/pg_trigger (fn_documentos_afastamento_validacao e o trigger ausentes).
--
-- Consequencia viva: src/services/afastamentoService.ts grava metadados no
-- upload do documento e faz .update({ validado }) na validacao. Sem essas
-- colunas o PostgREST devolve 42703 e as duas funcoes estao mortas em producao
-- (public.documentos_afastamento tem 0 linhas).
--
-- Reaplicacao idempotente da mesma definicao: ADD COLUMN IF NOT EXISTS,
-- CREATE INDEX IF NOT EXISTS, CREATE OR REPLACE FUNCTION e DROP/CREATE TRIGGER.
-- Rodar depois da 20260728172754 e no-op; rodar antes entrega o mesmo estado.
-- Sem backfill: a tabela esta vazia, o DEFAULT cobre qualquer linha futura.

ALTER TABLE public.documentos_afastamento
  ADD COLUMN IF NOT EXISTS validado boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS validado_em timestamptz,
  ADD COLUMN IF NOT EXISTS validado_por uuid,
  ADD COLUMN IF NOT EXISTS metadados jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_documentos_afastamento_afastamento
  ON public.documentos_afastamento (afastamento_id, created_at DESC);

-- Carimba automaticamente quem validou e quando
CREATE OR REPLACE FUNCTION public.fn_documentos_afastamento_validacao()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.validado IS DISTINCT FROM OLD.validado THEN
    IF NEW.validado THEN
      NEW.validado_em := now();
      NEW.validado_por := auth.uid();
    ELSE
      NEW.validado_em := NULL;
      NEW.validado_por := NULL;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.fn_documentos_afastamento_validacao() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_documentos_afastamento_validacao ON public.documentos_afastamento;
CREATE TRIGGER trg_documentos_afastamento_validacao
BEFORE UPDATE OF validado ON public.documentos_afastamento
FOR EACH ROW EXECUTE FUNCTION public.fn_documentos_afastamento_validacao();
