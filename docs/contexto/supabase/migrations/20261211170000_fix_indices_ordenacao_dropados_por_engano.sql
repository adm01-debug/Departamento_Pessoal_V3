-- Fix: recria 6 indices que foram dropados por engano pela familia #1248
-- (20261207101000/102000/103000_drop_indices_duplicados_*), ja mergeada em
-- main via PR #1401, antes de o workflow canonical-migrations ter chance de
-- aplica-la (confirmado ao vivo: gargalo de runners da issue #1078 ainda nao
-- rodou o lote).
--
-- Achado documentado na PR #1360 (que reconciliou o mesmo achado da PR #1357
-- para o caso da PR #1267): a escolha da familia #1248 para a etapa 233
-- (dedup de indices) foi feita sem comparar pg_stat_all_indexes:
--
-- 2 inversoes reais (confirmado ao vivo nesta sessao, idx_scan medido em
-- 2026-12-11): a familia #1248 dropa o indice QUENTE do par e mantem o frio.
--   - idx_registros_ponto_colab_data (301 scans) dropado; sobrevive
--     idx_registros_ponto_colaborador_data (0 scans).
--   - idx_registros_ponto_sem_batida (473 scans) dropado; sobrevive
--     idx_registros_ponto_empresa_data (0 scans).
--   Como ambos os pares sao colunas identicas, nao ha perda funcional (o
--   planner usa o sobrevivente), mas recriamos os nomes quentes originais
--   por seguranca e para nao confundir quem monitora idx_scan por nome.
--
-- 4 indices que NAO sao duplicados, sao a unica ordenacao ASC/DESC daquela
-- chave composta (perder a ordem forca Sort completo no lugar de Index
-- Scan em qualquer consulta que dependia dela):
--   - idx_batidas_colab_data (colaborador_id, data DESC)
--   - idx_batidas_empresa_data (empresa_id, data DESC)
--   - idx_desligamentos_data (empresa_id, data_desligamento)
--   - idx_folhas_empresa_competencia (empresa_id, competencia DESC)
--
-- IF NOT EXISTS: idempotente mesmo se a migration de drop ainda nao rodou
-- (recria em cima do que ja existe, sem custo) ou se ja rodou (recria do
-- zero, resolvendo o gap).
CREATE INDEX IF NOT EXISTS idx_registros_ponto_colab_data
  ON public.registros_ponto USING btree (colaborador_id, data);

CREATE INDEX IF NOT EXISTS idx_registros_ponto_sem_batida
  ON public.registros_ponto USING btree (empresa_id, data DESC);

CREATE INDEX IF NOT EXISTS idx_batidas_colab_data
  ON public.batidas_ponto USING btree (colaborador_id, data DESC);

CREATE INDEX IF NOT EXISTS idx_batidas_empresa_data
  ON public.batidas_ponto USING btree (empresa_id, data DESC);

CREATE INDEX IF NOT EXISTS idx_desligamentos_data
  ON public.desligamentos USING btree (empresa_id, data_desligamento);

CREATE INDEX IF NOT EXISTS idx_folhas_empresa_competencia
  ON public.folhas_pagamento USING btree (empresa_id, competencia DESC);
