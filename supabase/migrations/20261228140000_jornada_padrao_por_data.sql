-- Jornada padrão da empresa por data: horas por semana e em quantos dias.
--
-- Vale para quem não tem jornada própria no cadastro. Começa em 44 horas e 6 dias,
-- como o sistema sempre usou: nada muda agora. A EC 141/2026 fala em 42 horas e dois
-- repousos desde 16/12/2026; o RH muda por data quando o contador responder.
--
-- Mora em `parametros_fiscais`, ao lado do divisor da hora (20261228092000), com as
-- mesmas regras: todos leem, ninguém grava direto, a função confere quem pede, exige
-- o motivo e deixa na trilha. As horas e os dias entram juntos, na mesma data.
-- Idempotente. Volta: supabase/rollback/20261228140000_jornada_padrao_por_data_rollback.sql

CREATE UNIQUE INDEX IF NOT EXISTS parametros_fiscais_jornada_data_uk
  ON public.parametros_fiscais (tipo, vigencia_inicio) WHERE tipo IN ('jornada_semanal', 'dias_por_semana');

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.parametros_fiscais'::regclass
                    AND conname = 'parametros_fiscais_jornada_ck') THEN
    ALTER TABLE public.parametros_fiscais ADD CONSTRAINT parametros_fiscais_jornada_ck
      CHECK (tipo NOT IN ('jornada_semanal', 'dias_por_semana') OR (
        valor_fixo IS NOT NULL AND motivo IS NOT NULL AND length(btrim(motivo)) >= 10
        AND CASE tipo WHEN 'jornada_semanal' THEN valor_fixo BETWEEN 20 AND 44
                      ELSE valor_fixo IN (4, 5, 6) END));
  END IF;
END $$;

INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo)
SELECT v.tipo, DATE '1988-10-05', v.valor, v.motivo
  FROM (VALUES
    ('jornada_semanal', 44, 'Constituição, art. 7º, XIII: até 44 horas por semana'),
    ('dias_por_semana', 6, 'Divisão que o ponto usa desde o início: 44 horas em 6 dias')
  ) AS v(tipo, valor, motivo)
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_fiscais p WHERE p.tipo = v.tipo);

CREATE OR REPLACE FUNCTION public.definir_jornada_padrao(
  p_a_partir_de date, p_horas numeric, p_dias integer, p_motivo text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.is_admin(auth.uid())
    OR (public.has_role(auth.uid(), 'rh'::public.app_role)
        AND NOT EXISTS (SELECT 1 FROM public.empresas AS e
                         WHERE e.ativa IS NOT FALSE AND NOT public.pode_gerir_rh(e.id)))
  ) THEN
    RAISE EXCEPTION 'Só administrador ou RH de todas as empresas muda a jornada padrão.' USING ERRCODE = '42501';
  END IF;
  IF p_a_partir_de IS NULL OR p_horas IS NULL OR p_horas NOT BETWEEN 20 AND 44
     OR p_dias IS NULL OR p_dias NOT BETWEEN 4 AND 6 THEN
    RAISE EXCEPTION 'Informe a data de início, de 20 a 44 horas e de 4 a 6 dias por semana.' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION 'Escreva o motivo da mudança (pelo menos 10 letras).' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo, ativo)
  VALUES ('jornada_semanal', p_a_partir_de, p_horas, btrim(p_motivo), true),
         ('dias_por_semana', p_a_partir_de, p_dias, btrim(p_motivo), true)
  ON CONFLICT (tipo, vigencia_inicio) WHERE tipo IN ('jornada_semanal', 'dias_por_semana')
  DO UPDATE SET valor_fixo = EXCLUDED.valor_fixo, motivo = EXCLUDED.motivo, ativo = true;
END;
$function$;

REVOKE ALL ON FUNCTION public.definir_jornada_padrao(date, numeric, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_jornada_padrao(date, numeric, integer, text) TO authenticated;

COMMENT ON FUNCTION public.definir_jornada_padrao(date, numeric, integer, text) IS
  'Muda a jornada padrão (horas e dias por semana) a partir de uma data, com motivo. Administrador ou RH de todas as empresas ativas.';
