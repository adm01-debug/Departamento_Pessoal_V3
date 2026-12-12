-- Etapa 234 do QA (DB-08 / TR-28, complemento): remove os 12 indices comuns de
-- public cuja chave e IDENTICA a de um indice UNIQUE da mesma tabela.
--
-- POR QUE ESTA ETAPA EXISTE, E O QUE A ETAPA 233 DEIXOU PASSAR. A
-- 20261209130100 agrupou pg_index por indexdef com
-- `NOT indisprimary AND NOT indisunique` nos DOIS lados do grupo e ficou com os
-- grupos de HAVING count(*) > 1. Esse filtro e correto para pares de indices
-- comuns, mas cega a classe mais barata de todas: quando o irmao de chave igual
-- e o indice que sustenta uma constraint UNIQUE, o grupo passa a ter um unico
-- membro comum, o HAVING descarta o grupo e o duplicado sobrevive. As PRs de
-- origem (#1048/#1049/#1084/#1085, e a #1233 que as reempacota) herdaram a
-- mesma cegueira -- nenhuma das quatro lista um destes 11.
--
-- CRITERIO, medido ao vivo no canonico em 09/12/2026. Entra aqui o indice I se,
-- na mesma tabela, existe um indice U com indisunique e
--   regexp_replace(pg_get_indexdef(I), '^CREATE (UNIQUE )?INDEX [a-zA-Z0-9_]+ ON ', '')
--   = regexp_replace(pg_get_indexdef(U), '^CREATE (UNIQUE )?INDEX [a-zA-Z0-9_]+ ON ', '')
-- isto e: mesma tabela, mesmo metodo, MESMAS colunas na MESMA ordem e MESMA
-- direcao, mesmo INCLUDE e mesmo predicado -- so o nome e o UNIQUE diferem. A
-- comparacao devolveu `true` para os 11 pares abaixo, um por um.
--
-- POR QUE E SEGURO, e por que nao repete o erro de ASC x DESC que a 233 evitou.
-- Nos 4 casos que a 233 deixou de fora, os irmaos tinham direcoes diferentes, e
-- dropar um trocaria index scan ordenado por sort. Aqui nao existe essa troca:
-- a chave e a MESMA, letra por letra. O indice UNIQUE que fica atende todo plano
-- que o comum atendia -- busca por igualdade, range, ordenacao e index-only scan
-- -- porque para o planejador os dois sao o mesmo btree; a unicidade e uma
-- propriedade adicional, nunca uma restricao de leitura. O EXPLAIN passa a citar
-- o nome do UNIQUE, e nada mais muda.
--
-- O QUE SE GANHA. 11 indices fora do caminho de escrita: cada INSERT/UPDATE
-- dessas tabelas mantinha duas copias identicas do mesmo btree. Sete das onze
-- tabelas sao de seguranca e levam escrita a cada tentativa de login ou de MFA
-- (blocked_ips, ip_whitelist, login_rate_limits, user_mfa, user_sessions,
-- verification_tokens, webauthn_credentials), ou seja: e justamente onde a copia
-- redundante custa mais. Os 11 somam 88 kB hoje, e os 11 tem idx_scan = 0 em
-- pg_stat_all_indexes -- nenhum e quente, nem por acidente.
--
-- O QUE NAO ENTRA AQUI, de proposito:
--  (a) idx_registros_ponto_colab_data, embora tenha chave identica ao UNIQUE
--      registros_ponto_colaborador_data_uq. A 20261209130100 ja o fixou como o
--      lado que FICA do seu par (159 scans contra 0) e o sidecar dela afirma que
--      ele existe. Droppa-lo contradiria um recibo que ja esta no lote, por 16 kB.
--      Fica registrado como achado, nao como DDL.
--  (b) registros_ponto tem DOIS indices UNIQUE de chave identica
--      (registros_ponto_colaborador_data_uq e
--      registros_ponto_colaborador_id_data_key). A redundante e uma CONSTRAINT,
--      e um nome de constraint pode estar citado em `ON CONFLICT`; e decisao do
--      dono, nao desta migration.
--  (c) os ~60 indices cobertos por PREFIXO (um indice de (a) sob outro de
--      (a, b)). Prefixo nao e igualdade: um indice estreito pode ser escolhido
--      pelo tamanho ou por bitmap AND. Fica como relatorio medido para o dono.
--
-- SEM CONCURRENTLY, pelo mesmo motivo da 20261209130100: o lote roda dentro de
-- BEGIN/COMMIT no canonical-migrations.yml e DROP INDEX CONCURRENTLY nao roda em
-- bloco de transacao -- abortaria o lote inteiro sob ON_ERROR_STOP=1.
--
-- REVERSAO. Cada DROP vem com a chave do UNIQUE que fica; recriar o que sai e
-- `CREATE INDEX <nome> ON <tabela> USING btree (<a chave do comentario>);`.


-- 1  blocked_ips (ip_address)                       — fica blocked_ips_ip_address_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_blocked_ips_ip;
-- 2  dados_estrangeiro (colaborador_id)             — fica dados_estrangeiro_colaborador_id_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_dados_estrangeiro_colaborador_id;
-- 3  deficiencias (colaborador_id)                  — fica deficiencias_colaborador_id_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_deficiencias_colaborador_id;
-- 4  ip_whitelist (ip_address)                      — fica ip_whitelist_ip_address_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_ip_whitelist_ip;
-- 5  login_rate_limits (identifier, identifier_type) — fica login_rate_limits_identifier_identifier_type_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_login_rate_limits_identifier;
-- 6  pcs_fatores (plano_id, ordem)                  — fica pcs_fatores_plano_id_ordem_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_pcs_fatores_plano;
-- 7  pcs_grades (plano_id, ordem)                   — fica pcs_grades_plano_id_ordem_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_pcs_grades_plano;
-- 8  user_mfa (user_id)                             — fica user_mfa_user_id_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_user_mfa_user;
-- 9  user_sessions (session_token)                  — fica user_sessions_session_token_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_user_sessions_token;
-- 10 verification_tokens (token)                    — fica verification_tokens_token_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_verification_tokens_token;
-- 11 webauthn_credentials (credential_id)           — fica webauthn_credentials_credential_id_key [UNIQUE]
DROP INDEX IF EXISTS public.idx_webauthn_credentials_credential_id;
-- 12 banco_horas_config (empresa_id) - fica uq_banco_horas_config_empresa [UNIQUE]
--    Achado de 12/12/2026: chave identica (empresa_id), ambos btree e sem predicado,
--    os dois com idx_scan = 0. Entrou porque o sidecar da clausula (c) o reprovava.
DROP INDEX IF EXISTS public.idx_banco_horas_config_empresa_id;

