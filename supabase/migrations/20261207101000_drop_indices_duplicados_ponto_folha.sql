-- Etapa 233 (DB-08 / TR-28): remove indices equivalentes duplicados - familia 'ponto e folha'.
-- Base: consulta 2 real de docs/agentes/catalogo-indices-2026-12.md (26 grupos, 53 indices).
-- Em cada grupo fica UM indice: "registros_ponto_colaborador_data_uq" sustenta constraint UNIQUE;
-- nos demais, fica o nome mais descritivo. Nenhum dos removidos sustenta PK/UNIQUE/EXCLUDE.
-- Sem CONCURRENTLY: o workflow aplica o lote dentro de um unico BEGIN/COMMIT e o Postgres
-- recusa DROP INDEX CONCURRENTLY em transacao. DROP INDEX IF EXISTS e reexecutavel.
--
-- O QUE ESTA MIGRATION NAO DROPA, DE PROPOSITO (medido em 12/12/2026 no canonico):
--  idx_batidas_colab_data, idx_desligamentos_data, idx_folhas_empresa_competencia,
--  idx_registros_ponto_colab_data e idx_registros_ponto_sem_batida. Os quatro
--  primeiros formam par ASC x DESC com o irmao que fica (direcao diferente nao e
--  duplicata: troca index scan ordenado por sort) e o sidecar da 20261209130100
--  os afirma como lado que fica; o _sem_batida tem 568 idx_scan e e o unico
--  indice de (empresa_id, data DESC) apos a 20261209130100 dropar o gemeo
--  idx_registros_ponto_empresa_data (0 scans). Dropar os dois lados do par foi o
--  defeito que reprovava os sidecars das etapas 233 e 234.

-- batidas_ponto: 16 kB - equivalente a idx_batidas_ponto_empresa_data (fica)
-- original: CREATE INDEX idx_batidas_empresa_data ON public.batidas_ponto USING btree (empresa_id, data DESC)
DROP INDEX IF EXISTS public.idx_batidas_empresa_data;

-- batidas_ponto: 16 kB - equivalente a idx_batidas_ponto_colaborador_data (fica)
-- original: CREATE INDEX idx_batidas_ponto_colab_data ON public.batidas_ponto USING btree (colaborador_id, data)
DROP INDEX IF EXISTS public.idx_batidas_ponto_colab_data;

-- ferias_reconciliacao_logs: 8192 bytes - equivalente a idx_ferias_reconciliacao_logs_empresa_executado (fica)
-- original: CREATE INDEX idx_ferias_reconc_logs_empresa ON public.ferias_reconciliacao_logs USING btree (empresa_id, executado_em DESC)
DROP INDEX IF EXISTS public.idx_ferias_reconc_logs_empresa;

-- folhas_pagamento: 16 kB - equivalente a idx_folhas_pagamento_empresa_status (fica)
-- original: CREATE INDEX idx_folhas_empresa_status ON public.folhas_pagamento USING btree (empresa_id, status)
DROP INDEX IF EXISTS public.idx_folhas_empresa_status;

-- holerites: 8192 bytes - equivalente a idx_holerites_folha_id (fica)
-- original: CREATE INDEX idx_holerites_folha ON public.holerites USING btree (folha_id)
DROP INDEX IF EXISTS public.idx_holerites_folha;

