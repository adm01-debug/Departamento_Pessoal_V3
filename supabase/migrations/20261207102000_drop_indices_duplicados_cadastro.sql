-- Etapa 233 (DB-08 / TR-28): remove indices equivalentes duplicados - familia 'cadastro do colaborador'.
-- Base: consulta 2 real de docs/agentes/catalogo-indices-2026-12.md (26 grupos, 53 indices).
-- Em cada grupo fica UM indice: "registros_ponto_colaborador_data_uq" sustenta constraint UNIQUE;
-- nos demais, fica o nome mais descritivo. Nenhum dos removidos sustenta PK/UNIQUE/EXCLUDE.
-- Sem CONCURRENTLY de proposito: o apply do canonical-migrations.yml roda o lote
-- inteiro dentro de um unico BEGIN/COMMIT e DROP INDEX CONCURRENTLY aborta com
-- "cannot run inside a transaction block". O DROP simples toma ACCESS EXCLUSIVE
-- por milissegundos: a maior tabela desta familia tem 200 kB (asos).

-- anotacoes_colaborador: 8192 bytes - equivalente a idx_anotacoes_colaborador_colaborador_id (fica)
-- original: CREATE INDEX idx_anotacoes_col ON public.anotacoes_colaborador USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_anotacoes_col;

-- asos: 16 kB - equivalente a idx_asos_colaborador_id (fica)
-- original: CREATE INDEX idx_asos_col ON public.asos USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_asos_col;

-- beneficios_colaborador: 16 kB - equivalente a idx_beneficios_colaborador_colaborador_id (fica)
-- original: CREATE INDEX idx_beneficios_colaborador_colaborador ON public.beneficios_colaborador USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_beneficios_colaborador_colaborador;

-- contatos_emergencia: 8192 bytes - equivalente a idx_contatos_emergencia_colaborador_id (fica)
-- original: CREATE INDEX idx_contatos_emergencia_col ON public.contatos_emergencia USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_contatos_emergencia_col;

-- despesas: 16 kB - equivalente a idx_despesas_colaborador_id (fica)
-- original: CREATE INDEX idx_despesas_colaborador ON public.despesas USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_despesas_colaborador;

-- formacoes_academicas: 8192 bytes - equivalente a idx_formacoes_academicas_colaborador_id (fica)
-- original: CREATE INDEX idx_formacoes_col ON public.formacoes_academicas USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_formacoes_col;

-- historico_salarial: 8192 bytes - equivalente a idx_historico_salarial_colaborador_id (fica)
-- original: CREATE INDEX idx_historico_salarial_col ON public.historico_salarial USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_historico_salarial_col;

-- onboarding_colaborador: 16 kB - equivalente a idx_onboarding_colaborador_colaborador_id (fica)
-- original: CREATE INDEX idx_onboarding_colab ON public.onboarding_colaborador USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_onboarding_colab;

-- periodos_experiencia: 8192 bytes - equivalente a idx_periodos_experiencia_colaborador_id (fica)
-- original: CREATE INDEX idx_periodos_experiencia_col ON public.periodos_experiencia USING btree (colaborador_id)
DROP INDEX IF EXISTS public.idx_periodos_experiencia_col;

