import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createErrorResponse, enforceOrigin, getCorsHeaders, handlePreflight } from '../_shared/contract.ts';
import { vapidDoAmbiente } from '../_shared/webPush.ts';

// Chave PUBLICA VAPID do Web Push.
//
// Existe porque `VITE_VAPID_PUBLIC_KEY` é embutida no bundle: rotacionar a
// chave exigiria rebuild e redeploy do front, e enquanto o ambiente do front
// não tem a variável NENHUMA inscrição é possível (o navegador até cria a
// assinatura, mas o servidor não consegue entregar). Servindo a pública por
// aqui, rotacionar passa a ser só trocar o secret das Edge Functions.
//
// Pública por natureza: é a metade que vai no bundle de qualquer app Web Push.
// A privada (`VAPID_PRIVATE_KEY`) nunca aparece nesta resposta.
export async function handler(req: Request): Promise<Response> {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'GET') {
    return createErrorResponse('Method not allowed', 405, 'METHOD_NOT_ALLOWED', undefined, req);
  }
  const forbiddenOrigin = enforceOrigin(req);
  if (forbiddenOrigin) return forbiddenOrigin;

  const vapid = vapidDoAmbiente();
  if (!vapid) {
    return createErrorResponse(
      'Par VAPID não configurado nas Edge Functions (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY).',
      503,
      'VAPID_NAO_CONFIGURADO',
      undefined,
      req,
    );
  }

  return new Response(JSON.stringify({ publicKey: vapid.publicKey }), {
    status: 200,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  });
}

// Só sobe o servidor quando executado como função (não durante os testes).
if (import.meta.main) serve(handler);
