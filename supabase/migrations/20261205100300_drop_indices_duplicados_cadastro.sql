-- Etapa 233 do QA (DB-08 / TR-28), familia: cadastro.
--
-- 13 indices que repetem, em public, a mesma chave de outro indice da mesma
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

-- fica: idx_anotacoes_colaborador_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_anotacoes_col;
-- fica: idx_asos_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_asos_col;
-- fica: idx_beneficios_colaborador_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_beneficios_colaborador_colaborador;
-- fica: idx_contatos_emergencia_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_contatos_emergencia_col;
-- fica: idx_despesas_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_despesas_colaborador;
-- fica: idx_formacoes_academicas_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_formacoes_col;
-- fica: idx_historico_salarial_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_historico_salarial_col;
-- fica: idx_onboarding_colaborador_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_onboarding_colab;
-- fica: idx_periodos_experiencia_colaborador_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_periodos_experiencia_col;
-- fica: idx_auditoria_logs_created_at
DROP INDEX CONCURRENTLY IF EXISTS public.idx_auditoria_logs_created;
-- fica: idx_auditoria_logs_user_id
DROP INDEX CONCURRENTLY IF EXISTS public.idx_auditoria_logs_user;
-- fica: idx_idempotency_keys_expires
DROP INDEX CONCURRENTLY IF EXISTS public.idx_idempotency_expires;
-- fica: idx_login_attempts_email_created
DROP INDEX CONCURRENTLY IF EXISTS public.idx_login_attempts_email_hour;
