-- Desfaz 20261228140000_jornada_padrao_por_data.sql: tira a função, o limite e o índice.
-- As linhas ficam: nenhum dado se apaga, e o cálculo continua lendo as mesmas linhas.
DROP FUNCTION IF EXISTS public.definir_jornada_padrao(date, numeric, integer, text);
ALTER TABLE public.parametros_fiscais DROP CONSTRAINT IF EXISTS parametros_fiscais_jornada_ck;
DROP INDEX IF EXISTS public.parametros_fiscais_jornada_data_uk;
