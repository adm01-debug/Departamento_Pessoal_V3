-- Canal de mensagem aos colaboradores (decisao do dono, 14/12/2026):
-- toda mensagem a colaborador da PROMO BRINDES sai pelo WhatsApp do Zapp Web
-- V2 — tanto para o contato quanto para o grupo de trabalho do time. O DP
-- deixa de falar Evolution direto e passa a ser cliente do canal oficial do
-- Zapp (`external-send-message`), que ja tem ledger de idempotencia.
--
-- Excecao autorizada: em casos especificos o DP ainda pode mandar no WhatsApp
-- pessoal do colaborador. Por isso `canal_mensagem = 'auto'` (Zapp primeiro,
-- WhatsApp pessoal como reserva) e a chave `permitir_whatsapp_pessoal`, que o
-- RH desliga quando o colaborador nao deve receber no numero pessoal.
--
-- `times.grupo_key` NAO e cadastro de grupo: e a chave do grupo que vive no
-- Zapp (`external_groups.group_key`). Dono do dado de grupo e o Zapp; o DP
-- so guarda a referencia, sem copia.

ALTER TABLE public.whatsapp_config
  ADD COLUMN IF NOT EXISTS canal_mensagem text NOT NULL DEFAULT 'auto';

ALTER TABLE public.whatsapp_config
  ADD COLUMN IF NOT EXISTS permitir_whatsapp_pessoal boolean NOT NULL DEFAULT true;

ALTER TABLE public.times
  ADD COLUMN IF NOT EXISTS grupo_key text;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
     WHERE conname = 'whatsapp_config_canal_mensagem_check'
       AND conrelid = 'public.whatsapp_config'::regclass
  ) THEN
    ALTER TABLE public.whatsapp_config
      ADD CONSTRAINT whatsapp_config_canal_mensagem_check
      CHECK (canal_mensagem IN ('zapp', 'evolution', 'auto'));
  END IF;
END
$migration$;

COMMENT ON COLUMN public.whatsapp_config.canal_mensagem IS
  'Canal de entrega ao colaborador: zapp (so Zapp, falha fechado), auto (Zapp e WhatsApp pessoal como reserva) ou evolution (legado, WhatsApp pessoal direto).';
COMMENT ON COLUMN public.whatsapp_config.permitir_whatsapp_pessoal IS
  'Quando false, o DP nunca entrega no WhatsApp pessoal do colaborador: em auto, a reserva fica desligada e a mensagem falha se o Zapp recusar.';
COMMENT ON COLUMN public.times.grupo_key IS
  'Chave do grupo de trabalho no Zapp (external_groups.group_key). O grupo em si vive no Zapp; aqui so a referencia.';
