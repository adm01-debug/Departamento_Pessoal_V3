-- Publicacao do Realtime para as tabelas que a aplicacao assina.
--
-- Medido ao vivo em 14/12/2026: pg_publication_tables de supabase_realtime
-- listava apenas afdt_divergencias e security_alerts. Toda assinatura
-- postgres_changes nas demais tabelas ficava sem evento (canal SUBSCRIBED,
-- nenhum payload), deixando silenciosamente sem atualizacao:
--   src/hooks/useRealtimeDashboard.ts:55      (admissoes, desligamentos, ferias,
--                                              folhas_pagamento, registros_ponto)
--   src/hooks/useRealTimeSubscription.ts:41   (notificacoes,
--                                              solicitacoes_ajuste_ponto,
--                                              comunicados, audit_log, ...)
--   src/pages/NotificacoesPage.tsx:96         (notificacoes)
--   src/pages/ComunicacaoInternaPage.tsx:85   (comunicados)
--   src/components/ponto/AuditoriaPonto.tsx:168 (audit_log)
--
-- Idempotente: REPLICA IDENTITY FULL + ADD TABLE so quando a tabela ainda nao
-- esta na publicacao (mesmo padrao de 20260715135944 e 20260717181245).
DO $$
DECLARE
  tbl text;
  fila text[] := ARRAY[
    'admissoes',
    'desligamentos',
    'ferias',
    'folhas_pagamento',
    'registros_ponto',
    'notificacoes',
    'solicitacoes_ajuste_ponto',
    'comunicados',
    'audit_log',
    'colaboradores',
    'afastamentos'
  ];
  pendente record;
BEGIN
  FOREACH tbl IN ARRAY fila LOOP
    IF to_regclass(format('public.%I', tbl)) IS NULL THEN
      RAISE NOTICE 'realtime: tabela public.% ausente, ignorada', tbl;
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL', tbl);

    SELECT schemaname, tablename INTO pendente
      FROM pg_publication_tables
     WHERE pubname = 'supabase_realtime'
       AND schemaname = 'public'
       AND tablename = tbl;

    IF NOT FOUND THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;

COMMENT ON TABLE public.notificacoes IS
  'Assinada em tempo real por NotificacoesPage/AnalyticsSection (migration 20261214090000).';
