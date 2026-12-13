-- Verificacao: as quatro politicas de self-service existem e sao de SELECT.
DO $$
DECLARE
  faltando text;
BEGIN
  SELECT string_agg(t || '.' || p, ', ') INTO faltando
    FROM (VALUES
      ('folhas_pagamento','folhas_pagamento_self_read'),
      ('folha_itens','folha_itens_self_read'),
      ('exames','exames_self_read'),
      ('desligamentos','desligamentos_self_read')
    ) AS v(t, p)
   WHERE NOT EXISTS (
     SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = v.t AND policyname = v.p AND cmd = 'SELECT'
   );

  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'self-service: politicas ausentes ou nao-SELECT: %', faltando;
  END IF;
END $$;
SELECT 'ok' AS selfservice_rls_status;