// Cabeçalhos assinados do disparo de saída — envelope v2 do kit promo-tarefas.
//
// Até aqui o disparo assinava SÓ O CORPO (`sha256=HMAC(corpo)`) e não mandava
// carimbo: a assinatura não expirava e qualquer receptor que adote o kit recusa
// o DP com 401, porque o kit confere `sha256=HMAC("${x-timestamp}.${corpo}")`
// dentro de uma janela de 5 min (supabase/functions/_shared/promo-tarefas/
// assinatura.ts).
//
// `ENVELOPE_V1_COMPAT=true` é o botão de volta: o header canônico
// `x-webhook-signature` volta ao formato só-corpo (nenhum assinante antigo cai)
// e o v2 viaja em paralelo em `x-webhook-signature-v2` até o receptor migrar.
// Com a flag desligada (padrão) só o v2 é enviado.
import {
  CABECALHO_ASSINATURA,
  CABECALHO_TIMESTAMP,
  assinar as assinarEnvelopeV2,
} from '../_shared/promo-tarefas/assinatura.ts';

export const CABECALHO_ASSINATURA_V2_COMPAT = 'x-webhook-signature-v2';

/** Assinatura antiga: HMAC só do corpo, sem carimbo. Mantida para o compat. */
export async function assinarSoCorpo(segredo: string, corpo: string): Promise<string> {
  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(segredo),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(corpo));
  const hex = [...new Uint8Array(assinatura)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `sha256=${hex}`;
}

export function compatV1Ligado(valor: string | undefined | null): boolean {
  return (valor ?? '').trim().toLowerCase() === 'true';
}

/** Cabeçalhos do POST de um webhook de saída. Sem segredo, não assina nada. */
export async function cabecalhosDeEntrega(opts: {
  evento: string;
  eventId: string;
  corpo: string;
  segredo: string | null;
  compatV1?: boolean;
  agoraMs?: number;
}): Promise<Record<string, string>> {
  const timestamp = String(Math.floor((opts.agoraMs ?? Date.now()) / 1000));
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Webhook-Event': opts.evento,
    'X-Webhook-Event-Id': opts.eventId,
    [CABECALHO_TIMESTAMP]: timestamp,
    'User-Agent': 'DP-Core-Webhooks/1.0',
  };
  if (!opts.segredo) return headers;

  const v2 = await assinarEnvelopeV2(opts.segredo, timestamp, opts.corpo);
  if (opts.compatV1) {
    headers[CABECALHO_ASSINATURA] = await assinarSoCorpo(opts.segredo, opts.corpo);
    headers[CABECALHO_ASSINATURA_V2_COMPAT] = v2;
  } else {
    headers[CABECALHO_ASSINATURA] = v2;
  }
  return headers;
}
