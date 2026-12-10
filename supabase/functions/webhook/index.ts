import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { crypto } from 'https://deno.land/std@0.177.0/crypto/mod.ts';
import { validateRequest, corsHeaders, createErrorResponse } from '../_shared/contract.ts';
import { webhookSchema } from '../_shared/schemas/common.ts';
import { withMonitoring } from '../_shared/monitor.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { logRpcError } from '../_shared/rpc-error-logging.ts';

/**
 * Webhook de entrada (verificação HMAC + idempotência por event_id).
 *
 * `public.webhook_logs` é append-only: `trg_webhook_logs_no_update` (BEFORE UPDATE,
 * `audit_log_append_only()`) aborta qualquer UPDATE/DELETE. Por isso o desfecho NÃO
 * é gravado nessa tabela — ele é registrado em `public.auditoria` (`acao =
 * 'WEBHOOK_PROCESSADO' | 'WEBHOOK_FALHOU' | 'WEBHOOK_RECEBIDO_NAO_PROCESSADO'`,
 * `entidade = 'webhook_logs'`, `entidade_id` = id da linha em webhook_logs).
 * Para ler o desfecho de um evento:
 *
 *   SELECT acao, dados_novos, created_at
 *     FROM public.auditoria
 *    WHERE entidade = 'webhook_logs'
 *      AND dados_novos->>'event_id' = '<event_id>'
 *    ORDER BY created_at DESC;
 *
 * A linha `webhook_logs` guarda apenas o recebimento (`status = 'received'`).
 *
 * Processamento: NÃO existe. `processWebhookV1/V2` apenas registram o recebimento, então
 * a resposta é HTTP 202 com `processed: false` e `data.status =
 * 'recebido_nao_processado'`. Clientes externos devem tratar 202 como "aceito, sem
 * efeito" — não como sucesso de negócio. Eventos esperados: os mesmos aceitos por
 * `webhookSchema` (`event_id`, `event`, `data`, `timestamp?`, `version`) — nenhum deles
 * tem efeito no sistema até que uma rotina de processamento seja implementada.
 */

interface WebhookDesfecho {
  status: 'recebido_nao_processado';
  event: string;
  processed: false;
  aviso: string;
}

const AVISO_NAO_PROCESSADO =
  'Evento registrado para auditoria; nenhum processamento automático está implementado.';

/**
 * `public.webhook_logs.webhook_id` é NOT NULL com FK para `public.webhooks` (tabela de
 * webhooks de SAÍDA). O webhook de entrada não pertence a nenhum cadastro de saída, então
 * usamos um registro reservado, criado por migration (`*_webhook_entrada_webhook_id.sql`).
 * Mantenha o UUID em sincronia com a migration.
 */
const WEBHOOK_ENTRADA_ID = '00000000-0000-4000-8000-000000000001';

function desfechoNaoProcessado(event: string): WebhookDesfecho {
  return { status: 'recebido_nao_processado', event, processed: false, aviso: AVISO_NAO_PROCESSADO };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

const ACAO_AUDITORIA = {
  processado: 'WEBHOOK_PROCESSADO',
  falhou: 'WEBHOOK_FALHOU',
  naoProcessado: 'WEBHOOK_RECEBIDO_NAO_PROCESSADO',
} as const;

interface ContextoAuditoria {
  event_id: string;
  evento: string;
  version?: string;
}

/**
 * Registra o desfecho do webhook em `public.auditoria` (tabela que aceita escrita).
 * Bloqueante de propósito: se a auditoria não grava, a requisição falha — melhor o
 * remetente reenviar do que perder o rastro. Nunca inclui o payload (dado pessoal).
 */
async function registrarDesfecho(
  supabase: any,
  acao: string,
  ctx: ContextoAuditoria,
  webhookLogId: string | null,
  motivo?: string,
): Promise<{ ok: true } | { ok: false; erro: string }> {
  try {
    const { error } = await supabase.from('auditoria').insert({
      acao,
      entidade: 'webhook_logs',
      entidade_id: webhookLogId,
      dados_novos: {
        event_id: ctx.event_id,
        evento: ctx.evento,
        version: ctx.version ?? null,
        motivo: motivo ?? null,
        registrado_em: new Date().toISOString(),
      },
    });
    if (error) {
      const clientMessage = logRpcError(error, { rpcName: 'auditoria.insert', statusCode: 500 }, true);
      return { ok: false, erro: clientMessage };
    }
    return { ok: true };
  } catch (e) {
    console.error('Exceção ao registrar desfecho do webhook em auditoria:', (e as Error).message);
    return { ok: false, erro: (e as Error).message };
  }
}

async function verifySignature(payload: string, signature: string | null, secret: string | undefined): Promise<boolean> {
  if (!signature || !secret) return false;
  
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      encoder.encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify']
    );
    
    const sigHex = signature.startsWith('sha256=') ? signature.slice(7) : signature;
    const sigBytes = new Uint8Array(sigHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
    
    return await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes,
      encoder.encode(payload)
    );
  } catch (e) {
    console.error('Erro na verificação de assinatura:', e);
    return false;
  }
}

// Onda 29/35: hardening — payload cap, replay TTL via timestamp obrigatório em prod, redação.
const MAX_PAYLOAD_BYTES = 1_048_576; // 1 MiB
const REPLAY_TTL_SECONDS = 300; // 5 min

const IP_RATE_LIMIT = 60;
const IP_RATE_WINDOW_SEC = 60;

const REQUIRE_TIMESTAMP = (Deno.env.get('WEBHOOK_REQUIRE_TIMESTAMP') ?? 'true').toLowerCase() === 'true';
const SENSITIVE_HEADERS = new Set([
  'authorization', 'cookie', 'set-cookie', 'x-api-key', 'apikey',
  'x-hub-signature-256', 'x-hub-signature', 'x-webhook-signature',
]);

function redactHeaders(headers: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of headers.entries()) {
    out[k] = SENSITIVE_HEADERS.has(k.toLowerCase()) ? '[REDACTED]' : v;
  }
  return out;
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  return withMonitoring(req, 'webhook', async (supabase) => {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(supabase, { key: `webhook:${ip}`, limit: IP_RATE_LIMIT, windowSec: IP_RATE_WINDOW_SEC });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const secret = Deno.env.get('WEBHOOK_SECRET');
    const signature = req.headers.get('x-hub-signature-256');
    const timestampHeader = req.headers.get('x-webhook-timestamp');
    const payloadText = await req.clone().text();

    // Payload cap — evita DoS por corpo gigante
    if (payloadText.length > MAX_PAYLOAD_BYTES) {
      return createErrorResponse('Payload muito grande', 413, 'PAYLOAD_TOO_LARGE');
    }

    // Fail-closed: sem secret configurado, recusa TODAS as requisições (503).
    if (!secret) {
      console.error('WEBHOOK_SECRET não configurado — recusando webhook (fail-closed)');
      return createErrorResponse(
        'Webhook não configurado no servidor',
        503,
        'WEBHOOK_NOT_CONFIGURED'
      );
    }

    // Replay TTL: timestamp obrigatório por default (fail-closed contra replay).
    if (!timestampHeader) {
      if (REQUIRE_TIMESTAMP) {
        return createErrorResponse('Timestamp obrigatório (x-webhook-timestamp)', 401, 'TIMESTAMP_REQUIRED');
      }
    } else {
      const ts = Number(timestampHeader);
      if (!Number.isFinite(ts)) {
        return createErrorResponse('Timestamp inválido', 401, 'INVALID_TIMESTAMP');
      }
      const skewSec = Math.abs(Date.now() / 1000 - ts);
      if (skewSec > REPLAY_TTL_SECONDS) {
        return createErrorResponse('Timestamp fora da janela', 401, 'TIMESTAMP_EXPIRED');
      }
    }

    // Assinatura ausente ou inválida => 401. (crypto.subtle.verify é timing-safe.)
    // Se timestamp presente, assina "<timestamp>.<body>" para bloquear replay com novo ts.
    const signedPayload = timestampHeader ? `${timestampHeader}.${payloadText}` : payloadText;
    if (!(await verifySignature(signedPayload, signature, secret))) {
      return createErrorResponse('Assinatura inválida', 401, 'INVALID_SIGNATURE');
    }


    const { data, errorResponse } = await validateRequest(req, webhookSchema);
    if (errorResponse) return errorResponse;

    const webhookData = data!;

    // Idempotência: se event_id já foi processado, retornamos 200 com replay=true
    // sem re-executar side-effects (garante at-least-once → exactly-once semântica).
    const { data: existing } = await supabase
      .from('webhook_logs')
      .select('id, status')
      .eq('event_id', webhookData.event_id)
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ success: true, replay: true, event_id: webhookData.event_id }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, status: 200 }
      );
    }

    // Auditoria do recebimento (event_id UNIQUE serve como lock lógico contra corridas).
    // Redigimos headers sensíveis para evitar vazar tokens em logs/DB.
    //
    // `webhook_id` é NOT NULL + FK em `public.webhook_logs`: sem ele o INSERT falha com
    // 23502 e NENHUM webhook é registrado. O webhook de entrada não está vinculado a um
    // cadastro em `public.webhooks` (que é a tabela de webhooks de SAÍDA), então usamos
    // aqui o cadastro reservado criado em
    // `supabase/migrations/*_webhook_entrada_webhook_id.sql`. Se ele não existir, o
    // INSERT falha e respondemos 500 — melhor recusar do que aceitar sem rastro.
    const { data: inserido, error: insertErr } = await supabase
      .from('webhook_logs')
      .insert({
        webhook_id: WEBHOOK_ENTRADA_ID,
        event_id: webhookData.event_id,
        evento: webhookData.event,
        payload: webhookData,
        headers: redactHeaders(req.headers),
        status: 'received',
        version: webhookData.version,
        tentativa: 1,
      })
      .select('id')
      .maybeSingle();

    // Se corrida entre 2 workers → conflito de UNIQUE → tratamos como replay
    if (insertErr && (insertErr.code === '23505' || /duplicate|unique/i.test(insertErr.message))) {
      return jsonResponse({ success: true, replay: true, event_id: webhookData.event_id }, 200);
    }
    if (insertErr) {
      const clientMessage = logRpcError(insertErr, { rpcName: 'webhook_logs.insert', statusCode: 500 }, true);
      return createErrorResponse(clientMessage, 500, 'LOG_ERROR', undefined, req);
    }

    const webhookLogId = (inserido as { id?: string } | null)?.id ?? null;
    const contextoAuditoria: ContextoAuditoria = {
      event_id: webhookData.event_id,
      evento: webhookData.event,
      version: webhookData.version,
    };

    // Lógica de versionamento
    let result: WebhookDesfecho;
    try {
      if (webhookData.version === 'v2') {
        result = await processWebhookV2(webhookData, supabase);
      } else {
        result = await processWebhookV1(webhookData, supabase);
      }
    } catch (procErr) {
      const motivo = (procErr as Error)?.message ?? 'erro desconhecido';
      console.error('Falha ao processar webhook:', motivo);
      await registrarDesfecho(
        supabase,
        ACAO_AUDITORIA.falhou,
        contextoAuditoria,
        webhookLogId,
        motivo,
      );
      return createErrorResponse('Erro ao processar webhook', 500, 'PROCESS_ERROR', undefined, req);
    }

    const aud = await registrarDesfecho(
      supabase,
      ACAO_AUDITORIA.naoProcessado,
      contextoAuditoria,
      webhookLogId,
    );
    if (!aud.ok) {
      return createErrorResponse(
        'Recebido, mas não foi possível registrar o desfecho',
        500,
        'AUDIT_ERROR',
        undefined,
        req,
      );
    }

    // 202: recebido e registrado, mas sem processamento automático (nada é aplicado).
    // O remetente deve tratar 202 como "aceito, sem efeito" — não como sucesso de negócio.
    return jsonResponse(
      {
        success: true,
        processed: result.processed,
        data: result,
        version: webhookData.version,
        event_id: webhookData.event_id,
      },
      202,
    );
  });
});

// Sem processamento implementado: a função só devolve o desfecho "recebido e não
// processado". `supabase` fica na assinatura para quando os handlers reais existirem.
async function processWebhookV1(body: any, _supabase: any): Promise<WebhookDesfecho> {
  return desfechoNaoProcessado(body.event);
}

async function processWebhookV2(body: any, _supabase: any): Promise<WebhookDesfecho> {
  return desfechoNaoProcessado(body.event);
}
