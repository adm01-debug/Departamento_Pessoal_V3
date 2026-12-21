import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { corsHeaders, createErrorResponse, parseJsonBody } from '../_shared/contract.ts';

// RB-206 (corte do Bitrix24, plano de replicacao DEC-02 aprovada em 06/12/2026):
// o Departamento Pessoal passou a ser a origem dos colaboradores — cadastro
// direto (/colaboradores, /cargos, /departamentos) e importacao em massa
// (/importacao, Edge `importacao`). A sincronizacao com o Bitrix24 fica
// DESLIGADA: a rota continua existindo para responder aos chamadores antigos
// com um erro explicito e um ponteiro para o substituto, em vez de um 404
// silencioso. Nada foi apagado: as tabelas `bitrix24_config` e
// `bitrix24_sync_logs`, o historico e a implementacao original
// (`./_legado/implementacao-2025.ts`) seguem no repositorio.

const DESCONTINUADO_STATUS = 410;

function descontinuado(req: Request): Response {
  return createErrorResponse(
    'A sincronizacao com o Bitrix24 foi descontinuada: os colaboradores agora sao cadastrados ' +
      'diretamente no DP (Colaboradores, Cargos, Departamentos) ou importados em Importacao em Massa.',
    DESCONTINUADO_STATUS,
    'INTEGRACAO_DESCONTINUADA',
    undefined,
    req,
  );
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const csrf = await verifyCsrf(req);
    if (!csrf.ok) return csrf.response!;

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ success: false, error: 'Autenticacao obrigatoria' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { errorResponse } = await parseJsonBody(req);
    if (errorResponse) return errorResponse;

    return descontinuado(req);
  } catch {
    return descontinuado(req);
  }
});
