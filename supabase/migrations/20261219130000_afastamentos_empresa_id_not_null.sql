-- Etapa 149 do QA: aplicar NOT NULL em empresa_id nas tabelas ja saneadas.
--
-- Escopo deliberadamente minimo. Das 112 tabelas com empresa_id nullable
-- (levantamento da 147), so `afastamentos` tem derivacao inequivoca e foi
-- saneada pela 148 (20261204101000_empresa_id_backfill.sql). As demais ficam
-- nullable de proposito:
--   rubricas_folha (13 orfas) — sem colaborador_id; nao sao duplicatas e
--     atribui-las a uma empresa mudaria o catalogo de todas.
--   times (2) e departamentos (1) — registros de teste; remocao e delecao de
--     dado, decisao do dono.
--   audit_log, audit_log_unified, auditoria_logs, query_telemetry,
--     logs_sistema, backup_logs — NULL ali e esperado (evento de sistema).
--   as outras 99 — sem linha orfa, mas com escrita fora do caminho normal;
--     NOT NULL sem backfill provado abortaria o lote inteiro.
--
-- Ordem dentro da migration: reaplica o backfill (idempotente) e so depois
-- restringe. Se sobrar nulo, o ADD CONSTRAINT falha alto e o lote reprova em
-- vez de gravar um NOT NULL que nao vale.
--
-- Reverter: ALTER TABLE public.afastamentos ALTER COLUMN empresa_id DROP NOT NULL;
-- O backfill em si reverte por public.qa148_backfill_log.

DO $backfill$
BEGIN
  UPDATE public.afastamentos a
     SET empresa_id = c.empresa_id
    FROM public.colaboradores c
   WHERE c.id = a.colaborador_id
     AND a.empresa_id IS NULL
     AND c.empresa_id IS NOT NULL;
END
$backfill$;

DO $notnull$
DECLARE
  _nulos int;
BEGIN
  SELECT count(*) INTO _nulos FROM public.afastamentos WHERE empresa_id IS NULL;
  IF _nulos > 0 THEN
    RAISE EXCEPTION
      'QA-149: % afastamento(s) seguem com empresa_id nulo e sem derivacao por colaborador — resolver antes de restringir',
      _nulos;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'afastamentos'
       AND column_name = 'empresa_id'
       AND is_nullable = 'NO'
  ) THEN
    ALTER TABLE public.afastamentos ALTER COLUMN empresa_id SET NOT NULL;
  END IF;
END
$notnull$;

COMMENT ON COLUMN public.afastamentos.empresa_id IS
  'QA-149: NOT NULL desde 20261219130000. Preenchido na 148 por colaborador_id.';
