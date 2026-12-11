-- Sidecar de verificacao da 20261211100000 (somente leitura).
-- Prova que: (1) nao sobra nenhuma linha de public.ferias com status fora do
-- ciclo de vida (nem pendente, nem qualquer outra grafia fantasma); (2) o
-- CHECK chk_ferias_status esta validado.
SELECT CASE
  WHEN to_regclass('public.ferias') IS NULL THEN 'ok'
  WHEN EXISTS (
    SELECT 1 FROM public.ferias
     WHERE status IS NOT NULL
       AND status::text <> ALL (ARRAY[
         'solicitada','em_analise','pendente_aprovacao','aprovada','rejeitada',
         'cancelada','agendada','em_gozo','concluida','vencida'
       ]::text[])
  ) THEN 'FALHOU: ainda existe linha de public.ferias com status fora do ciclo de vida'
  WHEN NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conrelid = 'public.ferias'::regclass
       AND conname = 'chk_ferias_status'
  ) THEN 'FALHOU: chk_ferias_status nao existe'
  WHEN NOT (
    SELECT convalidated FROM pg_constraint
     WHERE conrelid = 'public.ferias'::regclass
       AND conname = 'chk_ferias_status'
  ) THEN 'FALHOU: chk_ferias_status continua NOT VALID'
  ELSE 'ok'
END;
