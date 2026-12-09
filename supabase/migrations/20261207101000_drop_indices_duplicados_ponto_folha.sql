-- Etapa 233 (DB-08 / TR-28): remove indices equivalentes duplicados - familia 'ponto e folha'.
-- Base: consulta 2 real de docs/agentes/catalogo-indices-2026-12.md (26 grupos, 53 indices).
-- Em cada grupo fica UM indice: "registros_ponto_colaborador_data_uq" sustenta constraint UNIQUE;
-- nos demais, fica o nome mais descritivo. Nenhum dos indices removidos sustenta PK/UNIQUE/EXCLUDE
-- (a unica constraint removida abaixo e uma SEGUNDA constraint UNIQUE equivalente a _uq, nao versionada).
-- Sem CONCURRENTLY de proposito: o apply do canonical-migrations.yml roda o lote
-- inteiro dentro de um unico BEGIN/COMMIT e DROP INDEX CONCURRENTLY aborta com
-- "cannot run inside a transaction block". O DROP simples toma ACCESS EXCLUSIVE
-- por milissegundos: a maior tabela desta familia tem 272 kB (registros_ponto).

-- batidas_ponto: 16 kB - equivalente a idx_batidas_ponto_colaborador_data (fica)
-- original: CREATE INDEX idx_batidas_colab_data ON public.batidas_ponto USING btree (colaborador_id, data DESC)
DROP INDEX IF EXISTS public.idx_batidas_colab_data;

-- batidas_ponto: 16 kB - equivalente a idx_batidas_ponto_empresa_data (fica)
-- original: CREATE INDEX idx_batidas_empresa_data ON public.batidas_ponto USING btree (empresa_id, data DESC)
DROP INDEX IF EXISTS public.idx_batidas_empresa_data;

-- batidas_ponto: 16 kB - equivalente a idx_batidas_ponto_colaborador_data (fica)
-- original: CREATE INDEX idx_batidas_ponto_colab_data ON public.batidas_ponto USING btree (colaborador_id, data)
DROP INDEX IF EXISTS public.idx_batidas_ponto_colab_data;

-- desligamentos: 16 kB - equivalente a idx_desligamentos_empresa_data (fica)
-- original: CREATE INDEX idx_desligamentos_data ON public.desligamentos USING btree (empresa_id, data_desligamento)
DROP INDEX IF EXISTS public.idx_desligamentos_data;

-- ferias_reconciliacao_logs: 8192 bytes - equivalente a idx_ferias_reconciliacao_logs_empresa_executado (fica)
-- original: CREATE INDEX idx_ferias_reconc_logs_empresa ON public.ferias_reconciliacao_logs USING btree (empresa_id, executado_em DESC)
DROP INDEX IF EXISTS public.idx_ferias_reconc_logs_empresa;

-- folhas_pagamento: 16 kB - equivalente a idx_folhas_pagamento_empresa_competencia (fica)
-- original: CREATE INDEX idx_folhas_empresa_competencia ON public.folhas_pagamento USING btree (empresa_id, competencia DESC)
DROP INDEX IF EXISTS public.idx_folhas_empresa_competencia;

-- folhas_pagamento: 16 kB - equivalente a idx_folhas_pagamento_empresa_status (fica)
-- original: CREATE INDEX idx_folhas_empresa_status ON public.folhas_pagamento USING btree (empresa_id, status)
DROP INDEX IF EXISTS public.idx_folhas_empresa_status;

-- holerites: 8192 bytes - equivalente a idx_holerites_folha_id (fica)
-- original: CREATE INDEX idx_holerites_folha ON public.holerites USING btree (folha_id)
DROP INDEX IF EXISTS public.idx_holerites_folha;

-- registros_ponto: 16 kB - equivalente a idx_registros_ponto_colaborador_data (fica)
-- original: CREATE INDEX idx_registros_ponto_colab_data ON public.registros_ponto USING btree (colaborador_id, data)
DROP INDEX IF EXISTS public.idx_registros_ponto_colab_data;

-- registros_ponto: 16 kB - equivalente a idx_registros_ponto_empresa_data (fica)
-- original: CREATE INDEX idx_registros_ponto_sem_batida ON public.registros_ponto USING btree (empresa_id, data DESC)
DROP INDEX IF EXISTS public.idx_registros_ponto_sem_batida;

-- registros_ponto (UNIQUE): 16 kB - equivalente a registros_ponto_colaborador_data_uq (fica)
-- original: ALTER TABLE public.registros_ponto ADD CONSTRAINT registros_ponto_colaborador_id_data_key
--           UNIQUE (colaborador_id, data)
-- Duas constraints UNIQUE identicas na mesma tabela dobram o custo de escrita e nao
-- protegem nada a mais. Fica a versionada (20260317003325_e3edf2b8-... cria _uq); esta
-- nasceu de DDL manual e nao existe em nenhum arquivo de migration -- uma reconstrucao
-- do banco a partir do repositorio nao a criaria. DROP CONSTRAINT nao aceita CONCURRENTLY;
-- e metadata-only e nao invalida a unicidade porque _uq segue de pe.
ALTER TABLE public.registros_ponto
  DROP CONSTRAINT IF EXISTS registros_ponto_colaborador_id_data_key;


