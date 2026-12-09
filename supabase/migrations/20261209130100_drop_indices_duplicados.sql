-- Etapa 233 do QA (DB-08 / TR-28): remove os 22 indices de public que repetem
-- exatamente a chave de outro indice da mesma tabela.
--
-- CRITERIO, E POR QUE ELE E MAIS ESTRITO QUE O DAS PRs DE ORIGEM. "Duplicado"
-- aqui e igualdade do indexdef inteiro depois de apagar so o nome: mesma tabela,
-- mesmo metodo, mesmas colunas, MESMA DIRECAO (ASC/DESC) e mesmo predicado
-- parcial. Medido ao vivo no canonico em 09/12/2026 agrupando
-- regexp_replace(pg_get_indexdef(indexrelid), '^CREATE (UNIQUE )?INDEX [^ ]+ ON ', 'ON ')
-- por HAVING count(*) > 1, sobre pg_index, excluindo indisprimary e indisunique
-- (nenhum indice que sustenta PK, UNIQUE ou exclusao entra nesta lista). Deu
-- exatamente 22 grupos, todos de tamanho 2. Dropar um lado de um par assim nao
-- muda plano nenhum: o outro atende identicamente.
--
-- QUAL DOS DOIS FICA: o de maior idx_scan em pg_stat_all_indexes, para nao
-- esfriar um indice quente; em empate (ambos 0), o de nome explicito. Em 6 dos
-- 22 pares o idx_scan desempata de verdade; nos outros 16 ambos estao em 0.
--
-- PROCEDENCIA E CORRECOES. As PRs #1049 e #1085 fizeram esta etapa. Juntas
-- acertam os 22 pares, e esta migration reaproveita essa medicao. As divergencias
-- entre elas foram resolvidas contra o catalogo vivo, nao por nome:
--
--  (1) #1049 EXCLUIU o par idx_registros_ponto_empresa_data x
--      idx_registros_ponto_sem_batida alegando "predicados diferentes". A
--      alegacao e falsa: pg_get_indexdef devolve, para os dois,
--      "ON public.registros_ponto USING btree (empresa_id, data DESC)" -- sem
--      clausula WHERE em nenhum. O nome "_sem_batida" sugere um indice parcial
--      que ele nao e. O par entra aqui, e fica o _sem_batida (356 scans contra 0).
--  (2) #1085 dropa, desse mesmo par, justamente o quente (_sem_batida). Invertido.
--      Mesma inversao em idx_registros_ponto_colab_data (108 scans, #1085 dropa)
--      e em idx_login_attempts_email_created (19 scans e 303 kB; o irmao
--      email_hour tem 0 scans e 434 kB -- dropar o irmao economiza mais disco).
--  (3) As duas PRs tratam ASC e DESC como equivalentes, e isso removeria o UNICO
--      indice de uma ordenacao. Ficam de fora desta migration, por isso:
--        - idx_batidas_ponto_empresa_data   (empresa_id, data)            ASC;  o irmao idx_batidas_empresa_data e DESC
--        - idx_batidas_colab_data           (colaborador_id, data DESC)         nao tem irmao de chave igual
--        - idx_desligamentos_data           (empresa_id, data_desligamento) ASC; o irmao idx_desligamentos_empresa_data e DESC
--        - idx_folhas_empresa_competencia   (empresa_id, competencia DESC);     o irmao idx_folhas_pagamento_empresa_competencia e ASC e tem 238 scans
--      Um btree (a, b DESC) nao atende "ORDER BY a, b ASC" em ordem: so a
--      reversao de TODAS as colunas e varrivel para tras. Dropar um desses troca
--      um index scan ordenado por um sort.
--
-- SEM CONCURRENTLY, pelo mesmo motivo da 20261209130000: o lote roda dentro de
-- BEGIN/COMMIT no canonical-migrations.yml e DROP INDEX CONCURRENTLY nao roda em
-- bloco de transacao -- abortaria o lote inteiro sob ON_ERROR_STOP=1.
--
-- REVERSAO. Cada DROP vem com o indexdef do indice que fica; o que sai tem a
-- mesma chave, entao recriar e copiar esse indexdef trocando o nome.

BEGIN;

-- par 1  anotacoes_colaborador (colaborador_id)                  — fica idx_anotacoes_colaborador_colaborador_id (0 x 0 scans)
DROP INDEX IF EXISTS public.idx_anotacoes_col;
-- par 2  asos (colaborador_id)                                   — fica idx_asos_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_asos_col;
-- par 3  auditoria_logs (created_at DESC)                        — fica idx_auditoria_logs_created_at (9 scans x 0)
DROP INDEX IF EXISTS public.idx_auditoria_logs_created;
-- par 4  batidas_ponto (colaborador_id, data)                    — fica idx_batidas_ponto_colaborador_data (0 x 0)
DROP INDEX IF EXISTS public.idx_batidas_ponto_colab_data;
-- par 5  beneficios_colaborador (colaborador_id)                 — fica idx_beneficios_colaborador_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_beneficios_colaborador_colaborador;
-- par 6  contatos_emergencia (colaborador_id)                    — fica idx_contatos_emergencia_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_contatos_emergencia_col;
-- par 7  despesas (colaborador_id)                               — fica idx_despesas_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_despesas_colaborador;
-- par 8  ferias_reconciliacao_logs (empresa_id, executado_em DESC) — fica idx_ferias_reconciliacao_logs_empresa_executado (0 x 0)
DROP INDEX IF EXISTS public.idx_ferias_reconc_logs_empresa;
-- par 9  folhas_pagamento (empresa_id, status)                   — fica idx_folhas_pagamento_empresa_status (1697 scans x 0)
DROP INDEX IF EXISTS public.idx_folhas_empresa_status;
-- par 10 formacoes_academicas (colaborador_id)                   — fica idx_formacoes_academicas_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_formacoes_col;
-- par 11 historico_salarial (colaborador_id)                     — fica idx_historico_salarial_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_historico_salarial_col;
-- par 12 holerites (folha_id)                                    — fica idx_holerites_folha_id (0 x 0)
DROP INDEX IF EXISTS public.idx_holerites_folha;
-- par 13 idempotency_keys (expires_at)                           — fica idx_idempotency_keys_expires (0 x 0)
DROP INDEX IF EXISTS public.idx_idempotency_expires;
-- par 14 login_attempts (email, created_at DESC)                 — fica idx_login_attempts_email_created (19 scans e 303 kB x 0 scans e 434 kB)
DROP INDEX IF EXISTS public.idx_login_attempts_email_hour;
-- par 15 metricas_processamento ("timestamp" DESC)               — fica idx_metricas_processamento_timestamp_desc (5899 scans x 0)
DROP INDEX IF EXISTS public.idx_metricas_processamento_timestamp;
-- par 16 notificacoes (empresa_id, created_at DESC)              — fica idx_notificacoes_empresa_created_desc (0 x 0)
DROP INDEX IF EXISTS public.idx_notificacoes_empresa_created;
-- par 17 notificacoes (user_id, created_at DESC) WHERE lida=false — fica idx_notificacoes_user_unread (0 x 0; o predicado e identico nos dois)
DROP INDEX IF EXISTS public.idx_notif_user_unread;
-- par 18 onboarding_colaborador (colaborador_id)                 — fica idx_onboarding_colaborador_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_onboarding_colab;
-- par 19 periodos_experiencia (colaborador_id)                   — fica idx_periodos_experiencia_colaborador_id (0 x 0)
DROP INDEX IF EXISTS public.idx_periodos_experiencia_col;
-- par 20 premiacoes_auditoria (entidade_tipo, entidade_id)       — fica idx_premiacoes_auditoria_entidade (0 x 0)
DROP INDEX IF EXISTS public.idx_premiacoes_aud_entidade;
-- par 21 registros_ponto (colaborador_id, data)                  — fica idx_registros_ponto_colab_data (108 scans x 0)
DROP INDEX IF EXISTS public.idx_registros_ponto_colaborador_data;
-- par 22 registros_ponto (empresa_id, data DESC)                 — fica idx_registros_ponto_sem_batida (356 scans x 0)
DROP INDEX IF EXISTS public.idx_registros_ponto_empresa_data;

COMMIT;
