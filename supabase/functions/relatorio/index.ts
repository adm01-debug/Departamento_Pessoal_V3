// DESCONTINUADA — nenhuma informação sai do sistema (regra do dono): o relatório
// gerado deixou de ser baixado daqui; a tela mostra o relatório na própria página
// (src/components/relatorios/RelatorioNaTelaDialog.tsx). Responde 410 e não lê nem
// grava nada; a pasta fica para que a publicação substitua a versão antiga que está no ar.
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, createErrorResponse } from '../_shared/contract.ts';

export function handler(req: Request): Response {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  return createErrorResponse(
    'Funcao descontinuada: gerar relatorio nao e permitido',
    410,
    'GONE',
    undefined,
    req,
  );
}

if (import.meta.main) serve(handler);
