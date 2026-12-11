-- ok só se o CHECK de status de adiantamentos_salariais aceita 'cancelado' e
-- continua recusando valor fora da lista (nada de CHECK afrouxado), e se
-- nenhuma linha viva está com status fora da lista.
SELECT CASE
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = to_regclass('public.adiantamentos_salariais')
       AND conname = 'adiantamentos_salariais_status_check'
       AND contype = 'c'
  )
    THEN 'FALHOU: constraint adiantamentos_salariais_status_check ausente'
  WHEN (SELECT pg_get_constraintdef(oid) FROM pg_constraint
         WHERE conrelid = to_regclass('public.adiantamentos_salariais')
           AND conname = 'adiantamentos_salariais_status_check')
       NOT LIKE '%cancelado%'
    THEN 'FALHOU: o CHECK nao aceita cancelado'
  WHEN (SELECT count(*) FROM (
          SELECT unnest(ARRAY['pendente','aprovado','rejeitado','pago','cancelado']) AS s
        ) esperado
        WHERE position(esperado.s in (
          SELECT pg_get_constraintdef(oid) FROM pg_constraint
           WHERE conrelid = to_regclass('public.adiantamentos_salariais')
             AND conname = 'adiantamentos_salariais_status_check')) = 0) > 0
    THEN 'FALHOU: o CHECK perdeu um dos 5 status esperados'
  WHEN EXISTS (
    SELECT 1 FROM public.adiantamentos_salariais
     WHERE status IS NOT NULL
       AND status NOT IN ('pendente','aprovado','rejeitado','pago','cancelado')
  )
    THEN 'FALHOU: existe adiantamento com status fora da lista'
  ELSE 'ok'
END AS resultado;
