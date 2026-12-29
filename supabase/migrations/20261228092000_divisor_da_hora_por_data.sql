-- Divisor da hora por data (hora extra, adicional noturno, faltas e descanso semanal).
--
-- 220 até 15/12/2026; 210 desde 16/12/2026 (semana de 42 horas); 200 desde
-- 16/12/2027 (40 horas): EC 141/2026, art. 6º, e Decreto 13.173/2026, art. 5º.
-- Mora em `parametros_fiscais`, tabela que já existe com vigência e está vazia,
-- para mudar pela tela da folha sem publicar o sistema. O 220 fica no histórico e
-- recalcula período anterior.
--
-- Todos leem. Ninguém grava direto na tabela: só pela função, que confere quem
-- pede (administrador, ou RH de todas as empresas ativas, porque o valor vale para
-- todas), exige o motivo e deixa a mudança na trilha. Ninguém apaga.
-- Folha fechada não muda. Idempotente. Volta:
-- supabase/rollback/20261228092000_divisor_da_hora_por_data_rollback.sql

ALTER TABLE public.parametros_fiscais ADD COLUMN IF NOT EXISTS motivo text;

CREATE UNIQUE INDEX IF NOT EXISTS parametros_fiscais_divisor_hora_data_uk
  ON public.parametros_fiscais (vigencia_inicio) WHERE tipo = 'divisor_hora';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.parametros_fiscais'::regclass
                    AND conname = 'parametros_fiscais_divisor_hora_ck') THEN
    ALTER TABLE public.parametros_fiscais ADD CONSTRAINT parametros_fiscais_divisor_hora_ck
      CHECK (tipo <> 'divisor_hora' OR (
        valor_fixo IS NOT NULL AND valor_fixo BETWEEN 150 AND 220
        AND motivo IS NOT NULL AND length(btrim(motivo)) >= 10));
  END IF;
END $$;

DROP TRIGGER IF EXISTS audit_parametros_fiscais ON public.parametros_fiscais;
CREATE TRIGGER audit_parametros_fiscais
  AFTER INSERT OR UPDATE OR DELETE ON public.parametros_fiscais
  FOR EACH ROW EXECUTE FUNCTION public.log_audit_change();

INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo)
SELECT 'divisor_hora', v.de, v.horas, v.motivo
  FROM (VALUES
    (DATE '1988-10-05', 220, 'Semana de 44 horas: Constituição, art. 7º, XIII, e CLT, art. 64'),
    (DATE '2026-12-16', 210, 'Semana de 42 horas: EC 141/2026, art. 6º, I, e Decreto 13.173/2026, art. 5º, I'),
    (DATE '2027-12-16', 200, 'Semana de 40 horas: EC 141/2026, art. 6º, II, e Decreto 13.173/2026, art. 5º, II')
  ) AS v(de, horas, motivo)
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_fiscais WHERE tipo = 'divisor_hora');

CREATE OR REPLACE FUNCTION public.definir_divisor_hora(p_a_partir_de date, p_horas numeric, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.is_admin(auth.uid())
    OR (public.has_role(auth.uid(), 'rh'::public.app_role)
        AND NOT EXISTS (SELECT 1 FROM public.empresas AS e
                         WHERE e.ativa IS NOT FALSE AND NOT public.pode_gerir_rh(e.id)))
  ) THEN
    RAISE EXCEPTION 'Só administrador ou RH de todas as empresas muda o divisor da hora.' USING ERRCODE = '42501';
  END IF;
  IF p_a_partir_de IS NULL OR p_horas IS NULL OR p_horas NOT BETWEEN 150 AND 220 THEN
    RAISE EXCEPTION 'Informe a data de início e um divisor entre 150 e 220.' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION 'Escreva o motivo da mudança (pelo menos 10 letras).' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo, ativo)
  VALUES ('divisor_hora', p_a_partir_de, p_horas, btrim(p_motivo), true)
  ON CONFLICT (vigencia_inicio) WHERE tipo = 'divisor_hora'
  DO UPDATE SET valor_fixo = EXCLUDED.valor_fixo, motivo = EXCLUDED.motivo, ativo = true
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.definir_divisor_hora(date, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_divisor_hora(date, numeric, text) TO authenticated;

COMMENT ON FUNCTION public.definir_divisor_hora(date, numeric, text) IS
  'Muda o divisor da hora a partir de uma data, com motivo. Administrador ou RH de todas as empresas ativas.';
