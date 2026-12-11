-- ============================================================
-- Sidecar da etapa 236 (TR-22). SO LEITURA. Falha se:
--   1. faltar tabela acordada em config_retencao;
--   2. o prazo divergir do acordado;
--   3. houver tabela na config SEM created_at (quebraria o purge);
--   4. houver tabela particionada na config (DELETE linha a linha);
--   5. a config apontar para tabela inexistente;
--   6. houver tabela de log SEM politica que o levantamento 235
--      declarou como coberta por cron (regressao de cobertura).
--
-- CONTRATO DO GATE (.github/workflows/canonical-migrations.yml, passo
-- "Verificar sidecars das migracoes"): a saida roda com `psql -At` e reprova se
-- QUALQUER linha nao vazia for diferente de `ok` (`grep -vx ok`) E reprova se a
-- saida for VAZIA. Um bloco DO imprime o rotulo "DO" no stdout, que reprova o
-- deploy mesmo com todas as assercoes passando -- por isso aqui cada assercao e
-- um SELECT que emite SEMPRE exatamente uma linha de uma coluna ('ok' ou a
-- mensagem de falha), e o arquivo termina com `SELECT 'ok';`.
--
-- O bloco DO original acumulava os 6 grupos de problema em v_erros e levantava
-- UM RAISE EXCEPTION no fim, com a lista no DETAIL. Aqui cada grupo e uma
-- assercao propria (1 a 6, na mesma ordem), cada uma agregada: a linha de falha
-- nomeia TODAS as tabelas do grupo, preservando o texto por item que o autor
-- escreveu. Nenhuma checagem do original ficou de fora. O
-- `RAISE NOTICE 'etapa 236 ok: ...'` final era mensagem de stderr, nao
-- assercao; o equivalente aqui e o `SELECT 'ok';` do fim.
--
-- As assercoes leem public.config_retencao direto, como o original: a tabela e
-- criada pela 20261207104000, de que esta etapa depende, e a existencia dela ja
-- e assercao do sidecar daquela migration.
-- ============================================================

-- 1. Presenca: toda tabela acordada tem politica ATIVA e sem legal_hold.
WITH esperado(tabela, dias) AS (
  VALUES
    ('audit_log'::text,                         1825),
    ('audit_logs',                              1825),
    ('auditoria',                               1825),
    ('auditoria_logs',                          1825),
    ('auditoria_contratual',                    1825),
    ('ferias_audit_log',                        1825),
    ('folha_auditoria',                         1825),
    ('folha_eventos_auditoria',                 1825),
    ('ponto_auditoria',                         1825),
    ('ponto_auditoria_fraude',                  1825),
    ('trilha_auditoria_ponto',                  1825),
    ('premiacoes_auditoria',                    1825),
    ('provisao_auditoria',                      1825),
    ('provisao_logs',                           1825),
    ('pii_access_logs',                          730),
    ('medidas_disciplinares_workflow_log',       730),
    ('ferias_aprovacoes_log',                    730),
    ('esocial_transmissao_logs',                 365),
    ('fgts_digital_logs',                        365),
    ('bitrix24_sync_logs',                       365),
    ('logs_integracoes',                         365),
    ('logs_sincronizacao',                       365),
    ('integracao_logs',                          365),
    ('webhook_logs',                             365),
    ('webhooks_logs',                            365),
    ('automacao_logs',                           365),
    ('log_envio_relatorios',                     365),
    ('whatsapp_mensagens_logs',                  365),
    ('logs_sistema',                             365),
    ('despesas_aprovacoes_log',                  365),
    ('login_lockouts',                            90),
    ('login_rate_limits',                         90),
    ('rate_limit_logs',                           90),
    ('auditoria_acesso_bancario',                 90)
)
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'etapa 236 falhou: '
              || string_agg('tabela ' || e.tabela || ' ausente da config_retencao',
                            '; ' ORDER BY e.tabela)
       END
FROM esperado e
WHERE NOT EXISTS (
  SELECT 1 FROM public.config_retencao c
  WHERE c.tabela = e.tabela AND c.ativo = true AND c.legal_hold = false
);

-- 2. Prazo: o numero de dias gravado bate o acordado no levantamento 235.
WITH esperado(tabela, dias) AS (
  VALUES
    ('audit_log'::text,                         1825),
    ('audit_logs',                              1825),
    ('auditoria',                               1825),
    ('auditoria_logs',                          1825),
    ('auditoria_contratual',                    1825),
    ('ferias_audit_log',                        1825),
    ('folha_auditoria',                         1825),
    ('folha_eventos_auditoria',                 1825),
    ('ponto_auditoria',                         1825),
    ('ponto_auditoria_fraude',                  1825),
    ('trilha_auditoria_ponto',                  1825),
    ('premiacoes_auditoria',                    1825),
    ('provisao_auditoria',                      1825),
    ('provisao_logs',                           1825),
    ('pii_access_logs',                          730),
    ('medidas_disciplinares_workflow_log',       730),
    ('ferias_aprovacoes_log',                    730),
    ('esocial_transmissao_logs',                 365),
    ('fgts_digital_logs',                        365),
    ('bitrix24_sync_logs',                       365),
    ('logs_integracoes',                         365),
    ('logs_sincronizacao',                       365),
    ('integracao_logs',                          365),
    ('webhook_logs',                             365),
    ('webhooks_logs',                            365),
    ('automacao_logs',                           365),
    ('log_envio_relatorios',                     365),
    ('whatsapp_mensagens_logs',                  365),
    ('logs_sistema',                             365),
    ('despesas_aprovacoes_log',                  365),
    ('login_lockouts',                            90),
    ('login_rate_limits',                         90),
    ('rate_limit_logs',                           90),
    ('auditoria_acesso_bancario',                 90)
)
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'etapa 236 falhou: '
              || string_agg('tabela ' || e.tabela || ' com ' || c.dias
                            || ' dias, esperado ' || e.dias,
                            '; ' ORDER BY e.tabela)
       END
FROM esperado e
JOIN public.config_retencao c
  ON c.tabela = e.tabela AND c.ativo = true AND c.legal_hold = false
WHERE c.dias <> e.dias;

-- 3. Toda tabela da config precisa de created_at: purge_old_records filtra por
--    created_at literal; sem a coluna o expurgo quebra.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'etapa 236 falhou: '
              || string_agg('tabela ' || c.tabela || ' na config sem coluna created_at',
                            '; ' ORDER BY c.tabela)
       END
FROM public.config_retencao c
JOIN pg_class pc ON pc.relname = c.tabela AND pc.relnamespace = 'public'::regnamespace
WHERE NOT EXISTS (
  SELECT 1 FROM pg_attribute a
  WHERE a.attrelid = pc.oid AND a.attname = 'created_at'
    AND a.attnum > 0 AND NOT a.attisdropped
);

-- 4. Nenhuma particionada na config: o certo para particao e DROP PARTITION.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'etapa 236 falhou: '
              || string_agg('tabela ' || c.tabela
                            || ' e particionada; usar DROP PARTITION, nao purge',
                            '; ' ORDER BY c.tabela)
       END
FROM public.config_retencao c
JOIN pg_class pc ON pc.relname = c.tabela AND pc.relnamespace = 'public'::regnamespace
WHERE pc.relkind = 'p';

-- 5. Nenhuma aponta para tabela inexistente.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'etapa 236 falhou: '
              || string_agg('tabela ' || c.tabela || ' na config nao existe',
                            '; ' ORDER BY c.tabela)
       END
FROM public.config_retencao c
WHERE to_regclass(format('public.%I', c.tabela)) IS NULL;

-- 6. Cobertura: o levantamento 235 mediu que estas ja tinham expurgo por cron.
--    Se sumirem da config depois desta etapa, voltam a guardar para sempre.
SELECT CASE
         WHEN count(*) = 0 THEN 'ok'
         ELSE 'etapa 236 falhou: '
              || string_agg('tabela ' || u.t || ' perdeu a politica', '; ' ORDER BY u.t)
       END
FROM unnest(ARRAY['login_attempts', 'query_telemetry']) AS u(t)
WHERE NOT EXISTS (
  SELECT 1 FROM public.config_retencao c WHERE c.tabela = u.t AND c.ativo
);

SELECT 'ok';
