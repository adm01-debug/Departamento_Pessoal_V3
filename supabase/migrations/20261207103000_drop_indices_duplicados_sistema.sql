-- Etapa 233 (DB-08 / TR-28): remove indices equivalentes duplicados - familia 'sistema e auditoria'.
-- Base: consulta 2 real de docs/agentes/catalogo-indices-2026-12.md (26 grupos, 53 indices).
-- Em cada grupo fica UM indice: "registros_ponto_colaborador_data_uq" sustenta constraint UNIQUE;
-- nos demais, fica o nome mais descritivo. Nenhum dos removidos sustenta PK/UNIQUE/EXCLUDE.
-- Sem CONCURRENTLY de proposito: o apply do canonical-migrations.yml roda o lote
-- inteiro dentro de um unico BEGIN/COMMIT e DROP INDEX CONCURRENTLY aborta com
-- "cannot run inside a transaction block". O DROP simples toma ACCESS EXCLUSIVE
-- por milissegundos: a maior tabela desta familia tem 1000 kB (auditoria_logs).

-- auditoria_logs: 40 kB - equivalente a idx_auditoria_logs_created_at (fica)
-- original: CREATE INDEX idx_auditoria_logs_created ON public.auditoria_logs USING btree (created_at DESC)
DROP INDEX IF EXISTS public.idx_auditoria_logs_created;

-- idempotency_keys: 8192 bytes - equivalente a idx_idempotency_keys_expires (fica)
-- original: CREATE INDEX idx_idempotency_expires ON public.idempotency_keys USING btree (expires_at)
DROP INDEX IF EXISTS public.idx_idempotency_expires;

-- metricas_processamento: 16 kB - equivalente a idx_metricas_processamento_timestamp_desc (fica)
-- original: CREATE INDEX idx_metricas_processamento_timestamp ON public.metricas_processamento USING btree ("timestamp" DESC)
DROP INDEX IF EXISTS public.idx_metricas_processamento_timestamp;

-- notificacoes: 16 kB - equivalente a idx_notificacoes_user_unread (fica)
-- original: CREATE INDEX idx_notif_user_unread ON public.notificacoes USING btree (user_id, created_at DESC) WHERE (lida = false)
DROP INDEX IF EXISTS public.idx_notif_user_unread;

-- notificacoes: 16 kB - equivalente a idx_notificacoes_empresa_created_desc (fica)
-- original: CREATE INDEX idx_notificacoes_empresa_created ON public.notificacoes USING btree (empresa_id, created_at DESC)
DROP INDEX IF EXISTS public.idx_notificacoes_empresa_created;

-- premiacoes_auditoria: 16 kB - equivalente a idx_premiacoes_auditoria_entidade (fica)
-- original: CREATE INDEX idx_premiacoes_aud_entidade ON public.premiacoes_auditoria USING btree (entidade_tipo, entidade_id)
DROP INDEX IF EXISTS public.idx_premiacoes_aud_entidade;

