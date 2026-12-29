//   requireRh (RH ou administrador)
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { requireRh, type AdminClient } from '../_shared/authz.ts';

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
    // 5) Somente RH/admin da empresa.
    const authz = await requireRh(admin as unknown as AdminClient, userId, filtros.empresaId, req);
    if (authz.denied) return authz.denied;
}
if (import.meta.main) serve(handler);
