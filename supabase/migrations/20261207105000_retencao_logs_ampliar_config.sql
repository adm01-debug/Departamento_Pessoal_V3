-- ============================================================
-- TR-22 / etapa 236: amplia a config_retencao as tabelas de log
-- que nao tinham politica, com os prazos aprovados.
--
-- Base do levantamento: docs/agentes/retencao-logs-2026-11.md
-- (etapa 235). Medido em producao: 54 tabelas de log, 36 MB de
-- 96 MB. 22 ja tinham expurgo por cron; 32 nao tinham nenhum.
--
-- REGRA DURA: purge_old_records filtra por created_at literal
-- (20260724130000_p3_065_lgpd_retencao_purge.sql:131). So entra
-- aqui tabela que TEM created_at. Ficam de fora, de proposito:
--   audit_log_unified           (so tem occurred_at; ja e expurgada
--                                por enforce_log_retention em 180d,
--                                cron lovable-log-retention)
--   audit_log_unified_archive, audit_log_unified_falhas,
--   backup_logs, dp_audit_config, ferias_reconciliacao_logs
--                               (sem created_at)
--   conformidade_ponto_logs    (coluna de data e "timestamp")
--   dp_audit_log + particoes   (particionada: o certo e DROP
--                               PARTITION, nao DELETE linha a linha)
--
-- NAO AGENDA PURGA. A primeira execucao tem de ser manual e com
-- dry_run = true. Ver a secao "Como verificar" da etapa 236.
--
-- Reversao: DELETE FROM public.config_retencao
--   WHERE aprovado_por = 'decisao dev senior - etapa 236';
--
-- Depende de: 20261207104000_fix_purge_old_records_row_count.sql
-- ============================================================

-- Coluna de auditoria da propria politica: quem definiu o prazo.
-- Sem isso nao se responde "por que guardamos 5 anos?" depois.
ALTER TABLE public.config_retencao
  ADD COLUMN IF NOT EXISTS familia      TEXT,
  ADD COLUMN IF NOT EXISTS base_legal   TEXT,
  ADD COLUMN IF NOT EXISTS aprovado_por TEXT;

COMMENT ON COLUMN public.config_retencao.familia IS
  'TR-22: agrupamento usado para explicar o prazo (auditoria_rh, log_tecnico, ...).';
COMMENT ON COLUMN public.config_retencao.base_legal IS
  'TR-22: norma que justifica o prazo. Preenchido na ampliacao da etapa 236.';

-- ------------------------------------------------------------
-- 1. Trilha de auditoria de RH - 1825 dias (5 anos)
--
-- CLT art. 11: prazo prescricional trabalhista de 5 anos. Apagar
-- antes disso destroi a prova de defesa em reclamacao. Inclui as
-- tabelas ORIGEM do espelhamento (fwd_to_audit_unified) - elas
-- nao tinham expurgo proprio e guardar so a copia unificada nao
-- resolve: o dado continua vivo na origem.
-- ------------------------------------------------------------
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size, familia, base_legal, aprovado_por)
VALUES
  ('audit_log',               1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('audit_logs',              1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('auditoria',               1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('auditoria_logs',          1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('auditoria_contratual',    1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('ferias_audit_log',        1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('folha_auditoria',         1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('folha_eventos_auditoria', 1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('ponto_auditoria',         1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('ponto_auditoria_fraude',  1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('trilha_auditoria_ponto',  1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('premiacoes_auditoria',    1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('provisao_auditoria',      1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236'),
  ('provisao_logs',           1825, true, 10000, 'auditoria_rh', 'CLT art. 11 (prescricao 5 anos)', 'decisao dev senior - etapa 236')
ON CONFLICT (tabela) DO UPDATE
  SET dias         = EXCLUDED.dias,
      familia      = EXCLUDED.familia,
      base_legal   = EXCLUDED.base_legal,
      aprovado_por = EXCLUDED.aprovado_por,
      updated_at   = now()
  WHERE public.config_retencao.dias IS DISTINCT FROM EXCLUDED.dias
     OR public.config_retencao.familia IS DISTINCT FROM EXCLUDED.familia;

-- ------------------------------------------------------------
-- 2. Log de acesso a dado pessoal - 730 dias (2 anos)
-- LGPD art. 37: o controlador deve manter registro das operacoes.
-- ------------------------------------------------------------
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size, familia, base_legal, aprovado_por)
VALUES
  ('pii_access_logs', 730, true, 10000, 'acesso_pii', 'LGPD art. 37 (registro de operacoes)', 'decisao dev senior - etapa 236')
ON CONFLICT (tabela) DO UPDATE
  SET dias = EXCLUDED.dias, familia = EXCLUDED.familia,
      base_legal = EXCLUDED.base_legal, aprovado_por = EXCLUDED.aprovado_por,
      updated_at = now()
  WHERE public.config_retencao.dias IS DISTINCT FROM EXCLUDED.dias;

-- ------------------------------------------------------------
-- 3. Log de workflow de RH - 730 dias (2 anos)
-- Sustenta decisao de RH que pode ser contestada (disciplinar,
-- aprovacao de ferias).
-- ------------------------------------------------------------
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size, familia, base_legal, aprovado_por)
VALUES
  ('medidas_disciplinares_workflow_log', 730, true, 5000, 'workflow_rh', 'Defesa em reclamacao trabalhista', 'decisao dev senior - etapa 236'),
  ('ferias_aprovacoes_log',              730, true, 5000, 'workflow_rh', 'Defesa em reclamacao trabalhista', 'decisao dev senior - etapa 236')
ON CONFLICT (tabela) DO UPDATE
  SET dias = EXCLUDED.dias, familia = EXCLUDED.familia,
      base_legal = EXCLUDED.base_legal, aprovado_por = EXCLUDED.aprovado_por,
      updated_at = now()
  WHERE public.config_retencao.dias IS DISTINCT FROM EXCLUDED.dias;

-- ------------------------------------------------------------
-- 4. Log tecnico - 365 dias
-- Diagnostico de integracao raramente volta 1 ano.
-- ------------------------------------------------------------
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size, familia, base_legal, aprovado_por)
VALUES
  ('esocial_transmissao_logs', 365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('fgts_digital_logs',        365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('bitrix24_sync_logs',       365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('logs_integracoes',         365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('logs_sincronizacao',       365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('integracao_logs',          365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('webhook_logs',             365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('webhooks_logs',            365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('automacao_logs',           365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('log_envio_relatorios',     365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('whatsapp_mensagens_logs',  365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de integracao', 'decisao dev senior - etapa 236'),
  ('logs_sistema',             365, true, 10000, 'log_tecnico', 'Operacao - diagnostico de aplicacao',  'decisao dev senior - etapa 236'),
  ('despesas_aprovacoes_log',  365, true, 5000,  'log_tecnico', 'Operacao - trilha de aprovacao',      'decisao dev senior - etapa 236')
ON CONFLICT (tabela) DO UPDATE
  SET dias = EXCLUDED.dias, familia = EXCLUDED.familia,
      base_legal = EXCLUDED.base_legal, aprovado_por = EXCLUDED.aprovado_por,
      updated_at = now()
  WHERE public.config_retencao.dias IS DISTINCT FROM EXCLUDED.dias;

-- ------------------------------------------------------------
-- 5. Log de login e seguranca - 90 dias
-- Padrao ja vigente do sistema em login_attempts.
-- ------------------------------------------------------------
INSERT INTO public.config_retencao (tabela, dias, ativo, batch_size, familia, base_legal, aprovado_por)
VALUES
  ('login_lockouts',            90, true, 5000, 'seguranca', 'Padrao interno de log de seguranca', 'decisao dev senior - etapa 236'),
  ('login_rate_limits',         90, true, 5000, 'seguranca', 'Padrao interno de log de seguranca', 'decisao dev senior - etapa 236'),
  ('rate_limit_logs',           90, true, 5000, 'seguranca', 'Padrao interno de log de seguranca', 'decisao dev senior - etapa 236'),
  ('auditoria_acesso_bancario', 90, true, 5000, 'seguranca', 'Padrao interno de log de seguranca', 'decisao dev senior - etapa 236')
ON CONFLICT (tabela) DO UPDATE
  SET dias = EXCLUDED.dias, familia = EXCLUDED.familia,
      base_legal = EXCLUDED.base_legal, aprovado_por = EXCLUDED.aprovado_por,
      updated_at = now()
  WHERE public.config_retencao.dias IS DISTINCT FROM EXCLUDED.dias;
