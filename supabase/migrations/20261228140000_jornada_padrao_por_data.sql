-- Jornada semanal da empresa por data, para o modelo de contrato e a jornada nova.
--
-- Começa em 44 horas, como o sistema sempre escreveu: nada muda agora. A EC 141/2026
-- fala em 42 horas desde 16/12/2026; o RH muda por data quando o contador responder.
-- O horário de cada pessoa no ponto não sai daqui: vem da escala e do departamento.
--
-- Mora em `parametros_fiscais`, ao lado do divisor da hora (20261228092000), com as
-- mesmas regras: todos leem, ninguém grava direto, a função confere quem pede, exige
-- o motivo e deixa na trilha.
-- Idempotente. Volta: supabase/rollback/20261228140000_jornada_padrao_por_data_rollback.sql

CREATE UNIQUE INDEX IF NOT EXISTS parametros_fiscais_jornada_data_uk
  ON public.parametros_fiscais (vigencia_inicio) WHERE tipo = 'jornada_semanal';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.parametros_fiscais'::regclass
                    AND conname = 'parametros_fiscais_jornada_ck') THEN
    ALTER TABLE public.parametros_fiscais ADD CONSTRAINT parametros_fiscais_jornada_ck
      CHECK (tipo <> 'jornada_semanal' OR (
        valor_fixo IS NOT NULL AND valor_fixo BETWEEN 20 AND 44
        AND motivo IS NOT NULL AND length(btrim(motivo)) >= 10));
  END IF;
END $$;

INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo)
SELECT 'jornada_semanal', DATE '1988-10-05', 44, 'Constituição, art. 7º, XIII: até 44 horas por semana'
 WHERE NOT EXISTS (SELECT 1 FROM public.parametros_fiscais WHERE tipo = 'jornada_semanal');

CREATE OR REPLACE FUNCTION public.definir_jornada_padrao(p_a_partir_de date, p_horas numeric, p_motivo text)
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
  IF p_a_partir_de IS NULL OR p_horas IS NULL OR p_horas NOT BETWEEN 20 AND 44 THEN
    RAISE EXCEPTION 'Informe a data de início e de 20 a 44 horas por semana.' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION 'Escreva o motivo da mudança (pelo menos 10 letras).' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.parametros_fiscais (tipo, vigencia_inicio, valor_fixo, motivo, ativo)
  VALUES ('jornada_semanal', p_a_partir_de, p_horas, btrim(p_motivo), true)
  ON CONFLICT (vigencia_inicio) WHERE tipo = 'jornada_semanal'
  DO UPDATE SET valor_fixo = EXCLUDED.valor_fixo, motivo = EXCLUDED.motivo, ativo = true;
END;
$function$;

REVOKE ALL ON FUNCTION public.definir_jornada_padrao(date, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.definir_jornada_padrao(date, numeric, text) TO authenticated;

COMMENT ON FUNCTION public.definir_jornada_padrao(date, numeric, text) IS
  'Muda a jornada semanal da empresa a partir de uma data, com motivo. Administrador ou RH de todas as empresas ativas.';
