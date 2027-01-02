-- Desfaz a 20261231230000: volta a politica ao predicado simples da 20261229124000.
DO $rollback$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='dependentes' AND policyname='dependente_arquivado_nao_aparece') THEN
    DROP POLICY "dependente_arquivado_nao_aparece" ON public.dependentes;
  END IF;
  CREATE POLICY dependente_arquivado_nao_aparece ON public.dependentes
    AS RESTRICTIVE FOR SELECT TO authenticated USING (arquivado_em IS NULL);
END
$rollback$;
DROP FUNCTION IF EXISTS public.fn_dependente_arquivado_nao_aparece(uuid);
