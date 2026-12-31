-- Desfaz a 20261229140000: a porta indicadores-360 sai do DP. Nao apaga dado de negocio.
DROP FUNCTION IF EXISTS public.indicadores_360_dp(text);
DROP FUNCTION IF EXISTS public.indicadores_360_dp_cadastros(uuid, text[]);
DROP FUNCTION IF EXISTS public.indicadores_360_dp_item(text, text, text, date, date, numeric, text, bigint, text);
DROP TABLE IF EXISTS public.indicadores_360_chaves;
NOTIFY pgrst, 'reload schema';
