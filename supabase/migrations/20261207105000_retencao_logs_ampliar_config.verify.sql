-- ============================================================
-- Sidecar da etapa 236 (TR-22). Falha se:
--   1. faltar tabela acordada em config_retencao;
--   2. o prazo divergir do acordado;
--   3. houver tabela na config SEM created_at (quebraria o purge);
--   4. houver tabela particionada na config (DELETE linha a linha);
--   5. a config apontar para tabela inexistente;
--   6. houver tabela de log SEM politica que o levantamento 235
--      declarou como coberta por cron (regressao de cobertura).
-- ============================================================

DO $verify$
DECLARE
  v_esperado CONSTANT TEXT[][] := ARRAY[
    ['audit_log',               '1825'],
    ['audit_logs',              '1825'],
    ['auditoria',               '1825'],
    ['auditoria_logs',          '1825'],
    ['auditoria_contratual',    '1825'],
    ['ferias_audit_log',        '1825'],
    ['folha_auditoria',         '1825'],
    ['folha_eventos_auditoria', '1825'],
    ['ponto_auditoria',         '1825'],
    ['ponto_auditoria_fraude',  '1825'],
    ['trilha_auditoria_ponto',  '1825'],
    ['premiacoes_auditoria',    '1825'],
    ['provisao_auditoria',      '1825'],
    ['provisao_logs',           '1825'],
    ['pii_access_logs',          '730'],
    ['medidas_disciplinares_workflow_log', '730'],
    ['ferias_aprovacoes_log',    '730'],
    ['esocial_transmissao_logs', '365'],
    ['fgts_digital_logs',        '365'],
    ['bitrix24_sync_logs',       '365'],
    ['logs_integracoes',         '365'],
    ['logs_sincronizacao',       '365'],
    ['integracao_logs',          '365'],
    ['webhook_logs',             '365'],
    ['webhooks_logs',            '365'],
    ['automacao_logs',           '365'],
    ['log_envio_relatorios',     '365'],
    ['whatsapp_mensagens_logs',  '365'],
    ['logs_sistema',             '365'],
    ['despesas_aprovacoes_log',  '365'],
    ['login_lockouts',            '90'],
    ['login_rate_limits',         '90'],
    ['rate_limit_logs',           '90'],
    ['auditoria_acesso_bancario', '90']
  ];
  v_linha  TEXT[];
  v_erros  TEXT[] := '{}';
  v_dias   INTEGER;
  v_falta  TEXT;
  v_sobra  RECORD;
BEGIN
  -- 1 e 2: presenca e prazo
  FOREACH v_linha SLICE 1 IN ARRAY v_esperado
  LOOP
    SELECT dias INTO v_dias
    FROM public.config_retencao
    WHERE tabela = v_linha[1] AND ativo = true AND legal_hold = false;

    IF NOT FOUND THEN
      v_erros := v_erros || format('tabela %s ausente da config_retencao', v_linha[1]);
    ELSIF v_dias <> v_linha[2]::integer THEN
      v_erros := v_erros || format('tabela %s com %s dias, esperado %s',
                                   v_linha[1], v_dias, v_linha[2]);
    END IF;
  END LOOP;

  -- 3: toda tabela da config precisa de created_at
  FOR v_sobra IN
    SELECT c.tabela
    FROM public.config_retencao c
    JOIN pg_class pc ON pc.relname = c.tabela AND pc.relnamespace = 'public'::regnamespace
    WHERE NOT EXISTS (
      SELECT 1 FROM pg_attribute a
      WHERE a.attrelid = pc.oid AND a.attname = 'created_at'
        AND a.attnum > 0 AND NOT a.attisdropped
    )
  LOOP
    v_erros := v_erros || format('tabela %s na config sem coluna created_at', v_sobra.tabela);
  END LOOP;

  -- 4: nenhuma particionada na config
  FOR v_sobra IN
    SELECT c.tabela
    FROM public.config_retencao c
    JOIN pg_class pc ON pc.relname = c.tabela AND pc.relnamespace = 'public'::regnamespace
    WHERE pc.relkind = 'p'
  LOOP
    v_erros := v_erros || format('tabela %s e particionada; usar DROP PARTITION, nao purge', v_sobra.tabela);
  END LOOP;

  -- 5: nenhuma aponta para tabela inexistente
  FOR v_sobra IN
    SELECT c.tabela
    FROM public.config_retencao c
    WHERE to_regclass(format('public.%I', c.tabela)) IS NULL
  LOOP
    v_erros := v_erros || format('tabela %s na config nao existe', v_sobra.tabela);
  END LOOP;

  -- 6: cobertura - o levantamento 235 mediu que estas ja tinham
  -- expurgo por cron. Se sumirem da config depois desta etapa,
  -- voltam a guardar para sempre.
  FOREACH v_falta IN ARRAY ARRAY[
    'login_attempts', 'query_telemetry'
  ]
  LOOP
    IF NOT EXISTS (SELECT 1 FROM public.config_retencao WHERE tabela = v_falta AND ativo) THEN
      v_erros := v_erros || format('tabela %s perdeu a politica', v_falta);
    END IF;
  END LOOP;

  IF array_length(v_erros, 1) > 0 THEN
    RAISE EXCEPTION 'etapa 236 falhou (% problema(s)):', array_length(v_erros, 1)
      USING DETAIL = array_to_string(v_erros, E'\n  - ');
  END IF;

  RAISE NOTICE 'etapa 236 ok: % tabelas conferidas em config_retencao', array_length(v_esperado, 1);
END;
$verify$;
