// DESCONTINUADA — o backup real (com gravação em storage e conferência do
// arquivo) é feito por ../backup-automatico/index.ts, que é o que a tela
// SystemHealthTab chama. Esta rota antiga só lia contagens, descartava tudo e
// registrava no log de auditoria um backup que nunca foi gravado: quem a
// chamasse ficava com a impressão de ter um backup que nunca existiu.
// Etapa 099 do QA: responde 410 Gone e não escreve mais nada.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, createErrorResponse } from '../_shared/contract.ts';

serve((req: Request): Response => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  return createErrorResponse(
    'Funcao descontinuada: use backup-automatico',
    410,
    'GONE',
    undefined,
    req,
  );
});
