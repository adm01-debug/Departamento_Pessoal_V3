-- Verificacao: todas as tabelas assinadas pela aplicacao estao publicadas.
DO $$
DECLARE
  faltando text;
BEGIN
  SELECT string_agg(t, ', ') INTO faltando
    FROM unnest(ARRAY[
      'admissoes','desligamentos','ferias','folhas_pagamento','registros_ponto',
      'notificacoes','solicitacoes_ajuste_ponto','comunicados','audit_log',
      'colaboradores','afastamentos'
    ]) AS t
   WHERE NOT EXISTS (
     SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
   );

  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'realtime: tabelas fora da publicacao: %', faltando;
  END IF;
END $$;
SELECT 'ok' AS realtime_publication_status;
