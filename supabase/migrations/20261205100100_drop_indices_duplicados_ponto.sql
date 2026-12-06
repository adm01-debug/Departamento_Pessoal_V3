-- Etapa 233 do QA (DB-08 / TR-28), familia: ponto.
--
-- 5 indices que repetem, em public, a mesma chave de outro indice da mesma
-- tabela (mesmas colunas, mesmo opclass, mesmo predicado parcial). Cada gravacao
-- atualiza todas as copias; o disco e pago duas vezes sem ganho de leitura.
--
-- Lista medida no catalogo do canonico em 2026-12-07 (pg_index x pg_stat_user_indexes),
-- NAO nas migrations: a etapa 231 mostrou que o repositorio declara indices que o
-- banco nao tem e vice-versa.
--
-- Regra de escolha: fica o de maior idx_scan; em empate, o de nome mais descritivo;
-- e NENHUM indice que sustenta PK, UNIQUE ou exclusao entra nesta lista --
-- (`*_key`, `*_pkey` e `*_u?q` foram todos preservados).
--
-- Indices PARCIAIS (WHERE ...) nao foram tocados: dois indices com a mesma chave e
-- predicados diferentes servem consultas diferentes. Foi o caso de
-- idx_batidas_ponto_anomalia x idx_batidas_anomalia_partial e de
-- idx_registros_ponto_empresa_data x idx_registros_ponto_sem_batida.
--
-- DROP INDEX CONCURRENTLY nao pode rodar dentro de transacao: uma linha por comando,
-- sem BEGIN/COMMIT. Reverter = recriar o indice com o indexdef original, que esta
-- colado no corpo da PR.

-- fica: idx_batidas_ponto_colaborador_data
DROP INDEX CONCURRENTLY IF EXISTS public.idx_batidas_colab_data;
-- fica: idx_batidas_ponto_colaborador_data
DROP INDEX CONCURRENTLY IF EXISTS public.idx_batidas_ponto_colab_data;
-- fica: idx_batidas_empresa_data
DROP INDEX CONCURRENTLY IF EXISTS public.idx_batidas_ponto_empresa_data;
-- fica: idx_registros_ponto_colab_data
DROP INDEX CONCURRENTLY IF EXISTS public.idx_registros_ponto_colaborador_data;
-- fica: idx_holerites_folha_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_holerites_folha;
