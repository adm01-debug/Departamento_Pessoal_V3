-- Desfaz 20261228092000_divisor_da_hora_por_data.sql: tira a função de mudança, a
-- trilha, o limite e o índice. As linhas do divisor e a coluna `motivo` ficam: nenhum
-- dado se apaga, e o cálculo continua lendo as mesmas linhas.
DROP FUNCTION IF EXISTS public.definir_divisor_hora(date, numeric, text);
DROP TRIGGER IF EXISTS audit_parametros_fiscais ON public.parametros_fiscais;
ALTER TABLE public.parametros_fiscais DROP CONSTRAINT IF EXISTS parametros_fiscais_divisor_hora_ck;
DROP INDEX IF EXISTS public.parametros_fiscais_divisor_hora_data_uk;
