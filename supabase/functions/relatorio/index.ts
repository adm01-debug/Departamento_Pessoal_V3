// DESCONTINUADA — nenhuma informação sai do sistema (regra do dono): a geração de relatório para fora do sistema
// foi retirada. Responde 410 e não lê nem grava nada; a pasta fica para que a
// publicação substitua a versão antiga que está no ar.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, createErrorResponse } from '../_shared/contract.ts';

serve((req: Request): Response => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  return createErrorResponse(
    'Funcao descontinuada: exportar dados nao e permitido',
    410,
    'GONE',
    undefined,
    req,
  );
});
