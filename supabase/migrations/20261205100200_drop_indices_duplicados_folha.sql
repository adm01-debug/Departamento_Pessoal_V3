-- Etapa 233 do QA (DB-08 / TR-28), familia: folha.
--
-- 7 indices que repetem, em public, a mesma chave de outro indice da mesma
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

-- fica: idx_folhas_pagamento_empresa_competencia
DROP INDEX CONCURRENTLY IF EXISTS public.idx_folhas_empresa_competencia;
-- fica: idx_folhas_pagamento_empresa_status
DROP INDEX CONCURRENTLY IF EXISTS public.idx_folhas_empresa_status;
-- fica: idx_desligamentos_empresa_data
DROP INDEX CONCURRENTLY IF EXISTS public.idx_desligamentos_data;
-- fica: idx_ferias_reconciliacao_logs_empresa_executado
DROP INDEX CONCURRENTLY IF EXISTS public.idx_ferias_reconc_logs_empresa;
-- fica: idx_premiacoes_auditoria_entidade
DROP INDEX CONCURRENTLY IF EXISTS public.idx_premiacoes_aud_entidade;
-- fica: idx_premiacoes_auditoria_usuario_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_premiacoes_aud_usuario_id;
-- fica: idx_metricas_processamento_timestamp_desc
DROP INDEX CONCURRENTLY IF EXISTS public.idx_metricas_processamento_timestamp;
