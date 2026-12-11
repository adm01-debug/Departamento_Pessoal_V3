-- Sidecar da 20261210090000_banco_horas_percentual_adicional.sql (etapa 124). SO LEITURA.
--
-- CONTRATO DO GATE: a saida roda com `psql -At` e reprova se qualquer linha nao
-- vazia for diferente de `ok` ou se a saida for vazia. Bloco DO imprime "DO" no
-- stdout e reprova o deploy; por isso um unico SELECT que emite SEMPRE uma linha.
--
-- A coluna de natureza existe, o CHECK (50,100) existe, o indice unico parcial
-- que garante a idempotencia por natureza existe e nenhum lancamento tem
-- percentual fora de 50/100.
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = 'banco_horas'
       AND column_name = 'percentual_adicional')
    THEN 'FALHOU: banco_horas.percentual_adicional nao existe'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.banco_horas'::regclass
       AND conname = 'banco_horas_percentual_adicional_valido')
    THEN 'FALHOU: CHECK banco_horas_percentual_adicional_valido nao existe'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_indexes
     WHERE schemaname = 'public' AND tablename = 'banco_horas'
       AND indexname = 'uq_banco_horas_credito_auto_por_natureza')
    THEN 'FALHOU: indice uq_banco_horas_credito_auto_por_natureza nao existe'
  WHEN EXISTS (
    SELECT 1 FROM public.banco_horas
     WHERE percentual_adicional IS NOT NULL
       AND percentual_adicional NOT IN (50, 100))
    THEN 'FALHOU: lancamento com percentual_adicional fora de 50/100'
  ELSE 'ok'
END;
