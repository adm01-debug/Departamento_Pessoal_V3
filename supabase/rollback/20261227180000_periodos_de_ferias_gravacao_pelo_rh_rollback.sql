-- Desfaz a 20261227180000. Se a 20261229101000 ja estiver aplicada, NAO rode: as regras sao dela tambem.
DO $$ BEGIN IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version = '20261229101000') THEN
  RAISE EXCEPTION 'as regras tambem sao da 20261229101000: nao retirar'; END IF; END $$;
DROP POLICY IF EXISTS rh_inclui ON public.periodos_aquisitivos;
DROP POLICY IF EXISTS rh_altera ON public.periodos_aquisitivos;
DROP POLICY IF EXISTS rh_exclui ON public.periodos_aquisitivos;
DROP POLICY IF EXISTS rh_inclui ON public.beneficio_regras_elegibilidade;
DROP POLICY IF EXISTS rh_altera ON public.beneficio_regras_elegibilidade;
DROP POLICY IF EXISTS rh_exclui ON public.beneficio_regras_elegibilidade;
