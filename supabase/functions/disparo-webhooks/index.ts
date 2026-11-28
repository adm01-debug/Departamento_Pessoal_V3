// disparo-webhooks — entrega outbound dos webhooks cadastrados em
// `webhooks_config` (a mesma tabela que a tela /integracoes usa).
//
// Antes desta função não existia NENHUM disparo de saída no sistema: a tela
// desabilitava o botão "Novo Webhook" com o aviso "Disparo de webhooks ainda
// não implementado", e o único webhook existente era o de ENTRADA (function
// `webhook`). Aqui o cadastro passa a ter efeito: para cada webhook ativo da
// empresa cuja lista `eventos` casa com o evento (ou contém '*'), fazemos um
// POST assinado com HMAC-SHA256 no header `x-webhook-signature`, registramos
// o desfecho em `webhooks_logs` e atualizamos `ultimo_envio`/`ultimo_status`.
//
// Contrato:
//   POST /functions/v1/disparo-webhooks
//   Header: x-dispatch-key: <WEBHOOK_DISPATCH_KEY>   (fail-closed: 503 sem ele)
//   Body:   { "empresa_id": "<uuid>", "evento": "colaborador.criado",
//             "payload": { ... }, "event_id"?: "<uuid>" }
//   Resposta: { success, event_id, entregas: [{ webhook_id, status_code, ok }] }
//
// Segurança:
//   - Fail-closed sem WEBHOOK_DISPATCH_KEY configurado (mesmo modelo do
//     webhook de entrada, que recusa tudo com 503 sem WEBHOOK_SECRET).
//   - A URL vem de configuração gravada por admin → passa por safeFetch com
//     tag 'webhook', que aplica o guard de SSRF (assertPublicHttpsUrl) e
//     revalida cada redirect.
//   - `secret` do webhook nunca sai na resposta nem nos logs.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { crypto } from 'https://deno.land/std@0.177.0/crypto/mod.ts';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { corsHeaders, createErrorResponse } from '../_shared/contract.ts';
import { safeFetch } from '../_shared/safe-fetch.ts';
import { sanitizarErro } from '../_shared/outboundDelivery.ts';

const MAX_PAYLOAD_BYTES = 1_048_576; // 1 MiB — mesmo teto do webhook de entrada
const TIMEOUT_MS = 10_000;
const RETRY_BACKOFF_MS = 500;

interface WebhookConfigRow {
  id: string;
  empresa_id: string | null;
  url: string;
  eventos: string[] | null;
  ativo: boolean | null;
  secret: string | null;
}

interface Corpo {
  empresa_id?: unknown;
  evento?: unknown;
  payload?: unknown;
  event_id?: unknown;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

/** Comparação timing-safe entre o header e a chave configurada. */
function chaveConfere(recebida: string | null, esperada: string): boolean {
  if (!recebida || recebida.length !== esperada.length) return false;
  let diff = 0;
  for (let i = 0; i < esperada.length; i++) diff |= recebida.charCodeAt(i) ^ esperada.charCodeAt(i);
  return diff === 0;
}

async function assinar(corpo: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const assinatura = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(corpo));
  const hex = Array.from(new Uint8Array(assinatura)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `sha256=${hex}`;
}

/** Um evento casa quando a lista tem o nome exato ou o curinga '*'. */
function eventoInteressa(eventos: string[] | null, evento: string): boolean {
  if (!Array.isArray(eventos) || eventos.length === 0) return false;
  return eventos.includes(evento) || eventos.includes('*');
}

async function entregar(
  supabase: SupabaseClient,
  webhook: WebhookConfigRow,
  evento: string,
  envelope: { event_id: string; event: string; data: unknown; timestamp: string },
  corpo: string,
): Promise<{ webhook_id: string; status_code: number | null; ok: boolean }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Webhook-Event': evento,
    'X-Webhook-Event-Id': envelope.event_id,
    'User-Agent': 'DP-Core-Webhooks/1.0',
  };
  if (webhook.secret) headers['X-Webhook-Signature'] = await assinar(corpo, webhook.secret);

  let statusCode: number | null = null;
  let resposta: string | null = null;
  let erro: string | null = null;

  // Uma retentativa imediata para erro de rede/5xx. O agendador que chama esta
  // função também pode reenviar — por isso o registro em log é por tentativa.
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    try {
      const res = await safeFetch(webhook.url, {
        method: 'POST',
        headers,
        body: corpo,
        timeoutMs: TIMEOUT_MS,
        tag: 'webhook',
      });
      statusCode = res.status;
      resposta = sanitizarErro(await res.text());
      erro = res.ok ? null : `HTTP ${res.status}`;
    } catch (e) {
      statusCode = null;
      erro = sanitizarErro(e instanceof Error ? e.message : String(e));
    }

    const ok = statusCode !== null && statusCode >= 200 && statusCode < 300;
    await supabase.from('webhooks_logs').insert({
      webhook_id: webhook.id,
      evento,
      payload: envelope,
      status_code: statusCode,
      resposta: resposta ?? erro,
    });

    if (ok) {
      await supabase
        .from('webhooks_config')
        .update({ ultimo_envio: new Date().toISOString(), ultimo_status: statusCode })
        .eq('id', webhook.id);
      return { webhook_id: webhook.id, status_code: statusCode, ok: true };
    }

    // 4xx é erro do destino (payload/URL) — nova tentativa não resolve.
    if (statusCode !== null && statusCode < 500) break;
    if (tentativa === 1) await new Promise((r) => setTimeout(r, RETRY_BACKOFF_MS));
  }

  await supabase
    .from('webhooks_config')
    .update({ ultimo_envio: new Date().toISOString(), ultimo_status: statusCode })
    .eq('id', webhook.id);

  return { webhook_id: webhook.id, status_code: statusCode, ok: false };
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return createErrorResponse('Método não permitido', 405, 'METHOD_NOT_ALLOWED');

  const dispatchKey = Deno.env.get('WEBHOOK_DISPATCH_KEY');
  if (!dispatchKey) {
    // Fail-closed: sem chave configurada, nada é disparado.
    return createErrorResponse('Disparo de webhooks não configurado no servidor', 503, 'DISPATCH_NOT_CONFIGURED');
  }
  if (!chaveConfere(req.headers.get('x-dispatch-key'), dispatchKey)) {
    return createErrorResponse('Chave de disparo inválida', 401, 'INVALID_DISPATCH_KEY');
  }

  const texto = await req.text();
  if (texto.length > MAX_PAYLOAD_BYTES) {
    return createErrorResponse('Payload muito grande', 413, 'PAYLOAD_TOO_LARGE');
  }

  let corpo: Corpo;
  try {
    corpo = JSON.parse(texto) as Corpo;
  } catch {
    return createErrorResponse('JSON inválido', 400, 'INVALID_JSON');
  }

  const empresaId = typeof corpo.empresa_id === 'string' ? corpo.empresa_id : '';
  const evento = typeof corpo.evento === 'string' ? corpo.evento.trim() : '';
  if (!UUID.test(empresaId)) return createErrorResponse('empresa_id inválido', 400, 'INVALID_EMPRESA_ID');
  if (!evento) return createErrorResponse('evento obrigatório', 400, 'INVALID_EVENTO');

  const eventId = typeof corpo.event_id === 'string' && UUID.test(corpo.event_id) ? corpo.event_id : crypto.randomUUID();
  const envelope = { event_id: eventId, event: evento, data: corpo.payload ?? null, timestamp: new Date().toISOString() };
  const corpoEnvio = JSON.stringify(envelope);

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: webhooks, error } = await supabase
    .from('webhooks_config')
    .select('id, empresa_id, url, eventos, ativo, secret')
    .eq('empresa_id', empresaId)
    .eq('ativo', true);
  if (error) {
    console.error('Erro ao carregar webhooks_config:', error.message);
    return createErrorResponse('Erro ao carregar webhooks', 500, 'CONFIG_ERROR');
  }

  const alvos = ((webhooks ?? []) as WebhookConfigRow[]).filter((w) => eventoInteressa(w.eventos, evento));
  if (alvos.length === 0) {
    return json({ success: true, event_id: eventId, entregas: [], motivo: 'nenhum webhook assina este evento' });
  }

  const entregas = await Promise.all(alvos.map((w) => entregar(supabase, w, evento, envelope, corpoEnvio)));
  return json({ success: true, event_id: eventId, entregas });
});

