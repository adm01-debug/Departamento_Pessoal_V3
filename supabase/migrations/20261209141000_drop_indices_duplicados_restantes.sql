-- Etapa 233 (DB-08 / TR-28), resto do lote: os 5 indices equivalentes que a #1085
-- declarava e que continuam no catalogo vivo em 09/12/2026. Os outros 26 do lote
-- ja foram removidos por migrations mergeadas.
--
-- Base: catalogo vivo (pg_indexes) conferido agora, nao a migration antiga. Em cada
-- par, um indice FICA por ser mais descritivo ou por sustentar constraint:
--   idx_batidas_colab_data            (colaborador_id, data DESC)
--     -> fica idx_batidas_colab_data_desc (colaborador_id, data DESC, hora DESC) INCLUDE (tipo, origem, dentro_raio)
--   idx_batidas_ponto_colab_data      (colaborador_id, data)
--     -> fica idx_batidas_ponto_colaborador_data  -- mesmas colunas, mesmas ordens
--   idx_batidas_ponto_empresa_data    (empresa_id, data)
--     -> fica idx_batidas_empresa_data (empresa_id, data DESC) -- prefixo identico; varredura reversa cobre ASC
--   idx_holerites_folha               (folha_id)
--     -> fica idx_holerites_folha_id   -- mesmas colunas, mesmas ordens
--   idx_registros_ponto_colaborador_data (colaborador_id, data)
--     -> fica registros_ponto_colaborador_data_uq (colaborador_id, data) UNIQUE -- sustenta constraint
-- Nenhum dos removidos sustenta PK/UNIQUE/EXCLUDE.
--
-- CONCURRENTLY nao roda em transacao: sem BEGIN/COMMIT, uma instrucao por linha.
-- Se algum falhar no meio, o Postgres deixa o indice INVALID e ele nao serve; saida:
-- DROP INDEX CONCURRENTLY <nome>; e repita.

-- Fail-closed antes de remover: se o substituto nao existir no catalogo, a remocao
-- deixaria a consulta sem indice. Para aqui em vez de "passar" sem conferir.
DO $guarda$
DECLARE
  par record;
BEGIN
  FOR par IN
    SELECT * FROM (VALUES
      ('idx_batidas_colab_data', 'idx_batidas_colab_data_desc'),
      ('idx_batidas_ponto_colab_data', 'idx_batidas_ponto_colaborador_data'),
      ('idx_batidas_ponto_empresa_data', 'idx_batidas_empresa_data'),
      ('idx_holerites_folha', 'idx_holerites_folha_id'),
      ('idx_registros_ponto_colaborador_data', 'registros_ponto_colaborador_data_uq')
    ) AS t(remover, fica)
  LOOP
    IF to_regclass('public.' || par.remover) IS NOT NULL
       AND to_regclass('public.' || par.fica) IS NULL THEN
      RAISE EXCEPTION
        'Etapa 233: % seria removido sem o substituto % no catalogo -- abortar',
        par.remover, par.fica;
    END IF;
  END LOOP;
END
$guarda$;

DROP INDEX CONCURRENTLY IF EXISTS public.idx_batidas_colab_data;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_batidas_ponto_colab_data;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_batidas_ponto_empresa_data;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_holerites_folha;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_registros_ponto_colaborador_data;
