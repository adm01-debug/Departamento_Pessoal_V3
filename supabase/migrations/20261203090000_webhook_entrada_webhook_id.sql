-- Etapa 084 do QA (docs/qa/04-PLANO.md): a tabela public.webhook_logs exige
-- webhook_id NOT NULL com FK para public.webhooks (tabela de webhooks de SAÍDA).
-- O endpoint de entrada (supabase/functions/webhook) não pertence a nenhum webhook
-- de saída; sem registro correspondente, 100% dos INSERTs em webhook_logs falham
-- com 23502 e nenhum recebimento é registrado.
--
-- Esta migration cria um registro reservado e inerte em public.webhooks apenas para
-- satisfazer a FK. Ele não dispara nada: ativo = false e eventos vazio.
-- O UUID é fixo e está hardcoded em supabase/functions/webhook/index.ts
-- (WEBHOOK_ENTRADA_ID) — manter os dois em sincronia.

INSERT INTO public.webhooks (
  id,
  empresa_id,
  nome,
  url,
  ativo,
  eventos,
  max_tentativas,
  timeout_segundos,
  retry_intervalo_segundos
)
VALUES (
  '00000000-0000-4000-8000-000000000001',
  NULL,
  'Webhook de entrada (registro técnico)',
  'https://invalid.local/webhook-entrada',
  false,
  ARRAY[]::text[],
  1,
  5,
  0
)
ON CONFLICT (id) DO NOTHING;
