// Edge `eventos-inbox`: recebedor genérico da malha (grava em evento_inbox sem duplicar).
// Fecha a ponta que faltava no DP: o kit RB-004 já publica e despacha a outbox
// (eventos-despachante), e a função SQL public.eventos_receber já existe
// (migrations/20261207130000_promo_eventos_kit.sql:212), mas nenhuma edge a expunha —
// então o que outro sistema mandasse para o DP não tinha onde pousar.
// Deploy com verify_jwt = false (a autenticação é a assinatura HMAC).
// Segredo: PROMO_EVENTOS_WEBHOOK_SECRETS (vários separados por vírgula = rotação).
// Sem segredo a função é fail-closed: responde 500 `sem_segredo` e não grava nada.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { lerSegredos } from '../_shared/promo-tarefas/assinatura.ts';
import { criarCaixaSupabase, criarHandlerRecebedor } from '../_shared/promo-tarefas/eventos.ts';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});

Deno.serve(criarHandlerRecebedor({
  segredos: lerSegredos(Deno.env.get('PROMO_EVENTOS_WEBHOOK_SECRETS')),
  caixa: criarCaixaSupabase(supabase),
}));
