import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { crypto } from 'https://deno.land/std@0.177.0/crypto/mod.ts';
import { validateRequest, corsHeaders, createErrorResponse } from '../_shared/contract.ts';
import { webhookSchema } from '../_shared/schemas/common.ts';
import { withMonitoring } from '../_shared/monitor.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { avaliarVersao } from './versionamento.ts';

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

// `webhook_logs.webhook_id` é NOT NULL com FK para `webhooks(id)`, mas este endpoint é
// de ENTRADA e não pertence a nenhum webhook de saída. Este UUID fixo aponta para o
// registro técnico inerte criado por
// `supabase/migrations/20261203090000_webhook_entrada_webhook_id.sql` (ativo = false,
// eventos vazio). Sem ele, todo INSERT em webhook_logs falha com 23502.
const WEBHOOK_ENTRADA_ID = '00000000-0000-4000-8000-000000000001';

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

// Etapa 275 — as guardas de borda do webhook saem numa função pura, sem banco e
// sem rede, no mesmo padrão que a etapa 057 aplicou em `_shared/contract.ts`.
// Sem isso o contrato só poderia ser testado com o servidor de funções no ar.
export type VereditoGuardaWebhook =
  | { ok: true }
  | { ok: false; status: number; code: string; message: string };

export async function avaliarGuardaWebhook(p: {
  secret: string | undefined;
  timestampHeader: string | null;
  signature: string | null;
  payloadText: string;
  exigirTimestamp: boolean;
  janelaSegundos: number;
  agoraSegundos: number;
}): Promise<VereditoGuardaWebhook> {
  // Payload cap — evita DoS por corpo gigante
  if (p.payloadText.length > MAX_PAYLOAD_BYTES) {
    return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Payload muito grande' };
  }

  // Fail-closed: sem secret configurado, recusa TODAS as requisições (503).
  if (!p.secret) {
    return {
      ok: false,
      status: 503,
      code: 'WEBHOOK_NOT_CONFIGURED',
      message: 'Webhook não configurado no servidor',
    };
  }

  // Replay TTL: timestamp obrigatório por default (fail-closed contra replay).
  if (!p.timestampHeader) {
    if (p.exigirTimestamp) {
      return {
        ok: false,
        status: 401,
        code: 'TIMESTAMP_REQUIRED',
        message: 'Timestamp obrigatório (x-webhook-timestamp)',
      };
    }
  } else {
    const ts = Number(p.timestampHeader);
    if (!Number.isFinite(ts)) {
      return { ok: false, status: 401, code: 'INVALID_TIMESTAMP', message: 'Timestamp inválido' };
    }
    if (Math.abs(p.agoraSegundos - ts) > p.janelaSegundos) {
      return { ok: false, status: 401, code: 'TIMESTAMP_EXPIRED', message: 'Timestamp fora da janela' };
    }
  }

  // Assinatura ausente ou inválida => 401. (crypto.subtle.verify é timing-safe.)
  // Se timestamp presente, assina "<timestamp>.<body>" para bloquear replay com novo ts.
  const signedPayload = p.timestampHeader ? `${p.timestampHeader}.${p.payloadText}` : p.payloadText;
  if (!(await verifySignature(signedPayload, p.signature, p.secret))) {
    return { ok: false, status: 401, code: 'INVALID_SIGNATURE', message: 'Assinatura inválida' };
  }

  return { ok: true };
}

// Etapa 275: o handler é exportado e só sobe servidor quando o arquivo é o
// entrypoint (`import.meta.main`), o mesmo padrão de `admissao-publica/index.ts`
// (etapa 277). Sem isso o contrato HTTP não pode ser testado: importar o módulo
// abriria um listener e o teste nunca teria como exercitar as guardas.
export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  return withMonitoring(req, 'webhook', async (supabase) => {
    const ip = getClientIp(req);
    const rl = await checkRateLimit(supabase, { key: `webhook:${ip}`, limit: IP_RATE_LIMIT, windowSec: IP_RATE_WINDOW_SEC });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const secret = Deno.env.get('WEBHOOK_SECRET');
    const timestampHeader = req.headers.get('x-webhook-timestamp');
    const payloadText = await req.clone().text();

    const guarda = await avaliarGuardaWebhook({
      secret,
      timestampHeader,
      signature: req.headers.get('x-hub-signature-256'),
      payloadText,
      exigirTimestamp: REQUIRE_TIMESTAMP,
      janelaSegundos: REPLAY_TTL_SECONDS,
      agoraSegundos: Date.now() / 1000,
    });
    if (!guarda.ok) {
      if (guarda.code === 'WEBHOOK_NOT_CONFIGURED') {
        console.error('WEBHOOK_SECRET não configurado — recusando webhook (fail-closed)');
      }
      return createErrorResponse(guarda.message, guarda.status, guarda.code);
    }

    const { data, errorResponse } = await validateRequest(req, webhookSchema);
    if (errorResponse) return errorResponse;

    const webhookData = data!;

    const versao = avaliarVersao(webhookData.version, Deno.env.get('WEBHOOK_V1_SUNSET'));
    if (versao.encerrada) {
      return createErrorResponse('Versão v1 do webhook encerrada; envie version "v2"', 410, 'VERSION_SUNSET');
    }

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
        { headers: { ...corsHeaders, ...versao.headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, status: 200 }
      );
    }

    // Auditoria do recebimento (event_id UNIQUE serve como lock lógico contra corridas)
    // Auditoria do recebimento (event_id UNIQUE serve como lock lógico contra corridas).
    // Redigimos headers sensíveis para evitar vazar tokens em logs/DB.
    const { data: logInserido, error: insertErr } = await supabase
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
      return new Response(
        JSON.stringify({ success: true, replay: true, event_id: webhookData.event_id }),
        { headers: { ...corsHeaders, ...versao.headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, status: 200 }
      );
    }
    if (insertErr) {
      console.error('Erro ao registrar webhook_log:', insertErr);
      return createErrorResponse('Erro ao registrar webhook', 500, 'LOG_ERROR');
    }

    // Etapa 083 do QA: `webhook_logs` é trilha append-only (trg_webhook_logs_no_update),
    // então o UPDATE que marcava 'processed'/'failed' sempre falhava e o erro era
    // engolido — todo evento ficava eternamente em 'received'. O desfecho passa a ser
    // escrito em `auditoria` (etapa 084), que aceita escrita e já é lida pelo painel.
    const logId = logInserido?.id ?? webhookData.event_id;
    let result;
    try {
      if (webhookData.version === 'v2') {
        result = await processWebhookV2(webhookData, supabase);
      } else {
        result = await processWebhookV1(webhookData, supabase);
      }
    } catch (procErr) {
      await registrarDesfecho(supabase, logId, webhookData, 'WEBHOOK_FALHOU', (procErr as Error).message);
      throw procErr;
    }

    // Etapa 085: nada de negócio é processado por esta função hoje. Responder 200
    // fazia o sistema externo acreditar que o evento foi aplicado no DP.
    const acao = result.processed ? 'WEBHOOK_PROCESSADO' : 'WEBHOOK_RECEBIDO_NAO_PROCESSADO';
    await registrarDesfecho(supabase, logId, webhookData, acao, null);

    return new Response(
      JSON.stringify({
        success: true,
        processed: result.processed,
        data: result,
        version: webhookData.version,
        event_id: webhookData.event_id,
        status: result.status,
        aviso: result.aviso,
      }),
      {
        headers: { ...corsHeaders, ...versao.headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        status: result.processed ? 200 : 202,
      }
    );
  });
}

if (import.meta.main) serve(handler);



/**
 * Etapa 084 do QA — desfecho durável do webhook.
 *
 * `webhook_logs` é append-only (não aceita UPDATE), então o desfecho vai para
 * `auditoria`, que é lida pelo painel de auditoria. Só campos de controle:
 * event_id, evento, versão e o motivo da falha — nunca o payload, que pode
 * trazer dado pessoal.
 *
 * Sem PII: `dados_novos` carrega apenas identificadores e a mensagem de erro.
 */
export async function registrarDesfecho(
  supabase: any,
  logId: string,
  body: { event_id: string; event: string; version?: string },
  acao: 'WEBHOOK_PROCESSADO' | 'WEBHOOK_FALHOU' | 'WEBHOOK_RECEBIDO_NAO_PROCESSADO',
  motivo: string | null
): Promise<void> {
  const { error } = await supabase.from('auditoria').insert({
    acao,
    entidade: 'webhook_logs',
    entidade_id: logId,
    dados_novos: {
      event_id: body.event_id,
      evento: body.event,
      version: body.version,
      ...(motivo ? { motivo } : {}),
    },
  });
  // Falha ao escrever a trilha não pode ser silenciosa, mas também não pode
  // transformar um evento já respondido em erro: registra e segue.
  if (error) {
    console.error('Falha ao registrar desfecho do webhook em auditoria', {
      acao,
      event_id: body.event_id,
      error: error.message,
    });
  }
}

/**
 * Etapa 085 do QA — o que esta função faz e o que falta.
 *
 * Recebe o evento, valida HMAC/timestamp, bloqueia replay por `event_id` e
 * registra em `webhook_logs` + `auditoria`. NÃO aplica o evento em nenhuma
 * tabela de RH: os eventos candidatos (admissão, desligamento, férias,
 * afastamento) ainda não têm contrato acordado com o emissor, e gravar dado de
 * RH com regra inventada é pior que não gravar. Por isso a resposta é 202 com
 * `processed: false`, para o emissor não achar que houve processamento.
 */
export async function processWebhookV1(body: any, supabase: any) {
  console.log('Webhook V1 recebido, sem processamento automático:', body.event);
  return {
    status: 'recebido_nao_processado',
    event: body.event,
    processed: false,
    aviso: 'Evento registrado para auditoria; nenhum processamento automático está implementado.',
  };
}

export async function processWebhookV2(body: any, supabase: any) {
  console.log('Webhook V2 recebido, sem processamento automático:', body.event);
  // V2 pode ter campos extras ou lógica diferente
  return {
    status: 'recebido_nao_processado',
    event: body.event,
    processed: false,
    aviso: 'Evento registrado para auditoria; nenhum processamento automático está implementado.',
    metadata: { received_at: new Date().toISOString() },
  };
}
