-- Desfaz 20261228092000_divisor_da_hora_por_data.sql: tira as regras de gravação, a
-- trilha, o limite e o índice. As linhas do divisor ficam guardadas, inativas: com
-- nenhuma ativa o cálculo volta a 220 em qualquer data.
DROP POLICY divisor_hora_admin_insere ON public.parametros_fiscais;
DROP POLICY divisor_hora_admin_altera ON public.parametros_fiscais;
UPDATE public.parametros_fiscais SET ativo = false WHERE tipo = 'divisor_hora';
DROP TRIGGER IF EXISTS audit_parametros_fiscais ON public.parametros_fiscais;
ALTER TABLE public.parametros_fiscais DROP CONSTRAINT IF EXISTS parametros_fiscais_divisor_hora_ck;
DROP INDEX IF EXISTS public.parametros_fiscais_divisor_hora_data_uk;
