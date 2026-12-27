-- Divisor da hora por data (hora extra, adicional noturno e faltas).
--
-- Hoje o divisor é 220 para todo mundo. O Decreto 13.173/2026, art. 5º, fala em
-- 210 desde 16/12/2026; enquanto o contador não confirma, continua 220. O valor
-- passa a morar em `parametros_fiscais`, tabela que já existe com vigência e está
-- vazia, para mudar em Configurações sem publicar o sistema.
--
-- Todos leem (a tela do RH calcula com ele). Só administrador grava, e só esta
-- linha; ninguém apaga; toda mudança vai para a trilha.
-- Folha fechada não muda. Idempotente. Volta:
-- supabase/rollback/20261228092000_divisor_da_hora_por_data_rollback.sql

CREATE UNIQUE INDEX IF NOT EXISTS parametros_fiscais_divisor_hora_data_uk
  ON public.parametros_fiscais (vigencia_inicio) WHERE tipo = 'divisor_hora';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.parametros_fiscais'::regclass
                    AND conname = 'parametros_fiscais_divisor_hora_ck') THEN
    ALTER TABLE public.parametros_fiscais ADD CONSTRAINT parametros_fiscais_divisor_hora_ck
      CHECK (tipo <> 'divisor_hora' OR (valor_fixo IS NOT NULL AND valor_fixo BETWEEN 150 AND 220));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                  AND tablename = 'parametros_fiscais' AND policyname = 'divisor_hora_admin_insere') THEN
    CREATE POLICY divisor_hora_admin_insere ON public.parametros_fiscais
      FOR INSERT TO authenticated
      WITH CHECK (tipo = 'divisor_hora' AND public.is_admin(auth.uid()));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public'
                  AND tablename = 'parametros_fiscais' AND policyname = 'divisor_hora_admin_altera') THEN
    CREATE POLICY divisor_hora_admin_altera ON public.parametros_fiscais
      FOR UPDATE TO authenticated
      USING (tipo = 'divisor_hora' AND public.is_admin(auth.uid()))
      WITH CHECK (tipo = 'divisor_hora' AND public.is_admin(auth.uid()));
  END IF;
END $$;

DROP TRIGGER IF EXISTS audit_parametros_fiscais ON public.parametros_fiscais;
CREATE TRIGGER audit_parametros_fiscais
  AFTER INSERT OR UPDATE OR DELETE ON public.parametros_fiscais
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();

INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo)
SELECT 'divisor_hora', DATE '2024-01-01', 220
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_fiscais WHERE tipo = 'divisor_hora');
