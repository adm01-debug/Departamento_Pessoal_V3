-- Verificação da migration 20261203090000_webhook_entrada_webhook_id.sql
-- (roda em modo read-only via canonical-migrations.yml mode=verify).
--
-- Esperado: 1 linha com ativo = false, eventos vazio e empresa_id nulo.

SELECT
  id,
  nome,
  ativo,
  empresa_id,
  coalesce(array_length(eventos, 1), 0) AS qtd_eventos
FROM public.webhooks
WHERE id = '00000000-0000-4000-8000-000000000001';
