// Fora do ar de propósito: o aquecimento saiu do sistema (QA-183, 12/2026) e ninguém a
// chama, mas a versão antiga continuava publicada. Só responde isto.
import { createErrorResponse, getCorsHeaders } from '../_shared/contract.ts';

export function handler(req: Request): Response {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  return createErrorResponse('Função fora do ar.', 410, 'DESATIVADA', undefined, req);
}

if (import.meta.main) Deno.serve(handler);
