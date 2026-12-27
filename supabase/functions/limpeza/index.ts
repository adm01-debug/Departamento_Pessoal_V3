// Desligada de propósito: histórico, auditoria e dado de pessoa são guardados para
// sempre (regra do dono, 12/2026). A função continua publicada só para responder
// isto a quem ainda a chame. O que ela fazia está em rotina-desligada.ts.
import { createErrorResponse, getCorsHeaders } from '../_shared/contract.ts';

export function handler(req: Request): Response {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  return createErrorResponse(
    'Limpeza desligada: os registros do sistema são guardados para sempre.',
    410,
    'DESATIVADA',
    undefined,
    req,
  );
}

if (import.meta.main) Deno.serve(handler);
