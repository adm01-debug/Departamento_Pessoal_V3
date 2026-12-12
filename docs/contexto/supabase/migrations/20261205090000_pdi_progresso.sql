-- Etapa 175 do plano de QA (docs/qa/04-PLANO.md, achado UI-19).
--
-- O plano de desenvolvimento (PDI) é criado, mas nunca mostra o quanto foi
-- cumprido: a tabela não tem percentual. A tela já está pronta para o dado e
-- está desligada por um interruptor (`PROGRESSO_PDI_DISPONIVEL`), justamente
-- para não inventar número.
--
-- Nullable e SEM default, de propósito: NULL significa "não acompanhado", que
-- é a distinção que a interface faz (`DETALHE_PROGRESSO_AUSENTE`). Um default
-- 0 passaria a afirmar "nada feito" em todos os planos já existentes, o que é
-- falso e daria ao gestor um dado inventado.

ALTER TABLE public.pdi_plano_desenvolvimento
  ADD COLUMN IF NOT EXISTS progresso smallint;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.pdi_plano_desenvolvimento'::regclass
      AND conname = 'pdi_plano_desenvolvimento_progresso_check'
  ) THEN
    ALTER TABLE public.pdi_plano_desenvolvimento
      ADD CONSTRAINT pdi_plano_desenvolvimento_progresso_check
      CHECK (progresso IS NULL OR (progresso >= 0 AND progresso <= 100));
  END IF;
END $$;

COMMENT ON COLUMN public.pdi_plano_desenvolvimento.progresso IS
  'Percentual de execucao (0-100) informado pelo gestor. NULL = nao acompanhado; nunca derivado do status.';
