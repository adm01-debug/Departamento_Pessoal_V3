import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { validateRequest, corsHeaders, createErrorResponse } from '../_shared/contract.ts';
import { uuidPg } from '../_shared/schemas/common.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireRh, type AdminClient } from '../_shared/authz.ts';
import { captureException } from '../_shared/sentry.ts';
import { entregarWhatsappColaborador, entregarWhatsappGrupo } from '../_shared/canalWhatsapp.ts';
import type { Database } from '../../../src/integrations/supabase/types.ts';

// Envio real de WhatsApp via Evolution API (instancia_url/api_key/instancia_nome
// em whatsapp_config). A chave nunca sai do servidor: o browser só invoca esta
// função e recebe o desfecho — status 'sent'/'failed' gravado no log append-only
// (whatsapp_mensagens_logs não aceita UPDATE, então o insert já carrega o
// status final; nunca existe uma linha 'pending' transitória).

// Dois destinos: colaborador (numero em `telefone`) ou grupo de trabalho do
// time (chave do grupo no Zapp, via `time_id`). O grupo so existe no Zapp Web
// V2 — nao ha fallback para o WhatsApp pessoal (decisao do dono, 14/12/2026).
const bodySchema = z.object({
  empresa_id: uuidPg(),
  telefone: z.string().min(8).max(20).optional(),
  time_id: uuidPg().optional(),
  mensagem: z.string().min(1).max(4096).optional(),
  colaborador_id: uuidPg().optional(),
  template_id: uuidPg().optional(),
}).strict().refine(
  (v) => v.mensagem !== undefined || v.template_id !== undefined,
  { message: 'mensagem ou template_id obrigatório' },
).refine(
  (v) => v.telefone !== undefined || v.time_id !== undefined,
  { message: 'telefone ou time_id obrigatório' },
).refine(
  (v) => !(v.telefone !== undefined && v.time_id !== undefined),
  { message: 'informe telefone ou time_id, não os dois' },
);

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const csrf = await verifyCsrf(req.clone());
  if (!csrf.ok) return csrf.response!;

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
  }
  const userId = userData.user.id;

  const admin = createClient<Database>(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
  const rl = await checkRateLimit(admin, { key: `whatsapp-send:${userId}`, limit: 30, windowSec: 60 });
  if (!rl.allowed) return rateLimitResponse(rl, req);

  const { data: body, errorResponse } = await validateRequest(req, bodySchema);
  if (errorResponse) return errorResponse;
  const { empresa_id, telefone, time_id, colaborador_id, template_id } = body!;

  const authz = await requireRh(admin as unknown as AdminClient, userId, empresa_id, req);
  if (authz.denied) return authz.denied;

  // Destino do grupo fica registrado no log com prefixo, para a trilha nao
  // confundir grupo com numero de colaborador.
  let telefoneDestino: string | null = telefone ?? null;

  const registrarLog = async (log: {
    status: 'sent' | 'failed';
    mensagem_id_externo?: string | null;
    error_message?: string | null;
  }) => {
    const { data: row, error } = await admin
      .from('whatsapp_mensagens_logs')
      .insert({
        empresa_id,
        colaborador_id: colaborador_id ?? null,
        telefone: telefoneDestino!,
        template_id: template_id ?? null,
        status: log.status,
        mensagem_id_externo: log.mensagem_id_externo ?? null,
        error_message: log.error_message ?? null,
      })
      .select('id')
      .single();
    if (error) throw error;
    return row.id as string;
  };

  try {
    let mensagem = body!.mensagem;
    if (template_id) {
      const { data: tpl, error: tplErr } = await admin
        .from('whatsapp_templates')
        .select('conteudo')
        .eq('id', template_id)
        .eq('empresa_id', empresa_id)
        .maybeSingle();
      if (tplErr) throw tplErr;
      if (!tpl) return createErrorResponse('Template não encontrado', 404, 'TEMPLATE_NOT_FOUND');
      // Template é a fonte da mensagem quando informado — conteúdo salvo pelo RH.
      mensagem = tpl.conteudo;
    }

    // Canal de mensagem ao colaborador (decisão do dono, 14/12/2026): Zapp Web
    // V2 é o caminho principal; o WhatsApp pessoal só entra como reserva
    // autorizada pela configuração da empresa.
    // Grupo de trabalho do time: a chave cadastrada em `times.grupo_key` e o
    // destino; sem ela nao ha para onde enviar.
    let envio;
    if (time_id) {
      const { data: time, error: timeErr } = await admin
        .from('times')
        .select('id, nome, grupo_key')
        .eq('id', time_id)
        .eq('empresa_id', empresa_id)
        .maybeSingle();
      if (timeErr) throw timeErr;
      const grupoKey = (time?.grupo_key ?? '').trim();
      if (!time || !grupoKey) {
        return createErrorResponse('O time não tem grupo cadastrado no Zapp', 400, 'TIME_SEM_GRUPO');
      }
      telefoneDestino = `grupo:${grupoKey}`;
      envio = await entregarWhatsappGrupo(admin, {
        empresaId: empresa_id,
        grupoKey,
        mensagem: mensagem!,
        requestId: crypto.randomUUID(),
      });
    } else {
      // O Zapp resolve o contato por id/e-mail; telefone sozinho e recusado
      // (`telefone_nao_aceito`). Quando o chamador manda o colaborador, o
      // vinculo sai do proprio DP; sem ele, resta o e-mail.
      const { data: alvo, error: alvoErr } = await admin
        .from('colaboradores')
        .select('id, email, email_corporativo, email_pessoal, whatsapp, celular, telefone')
        .eq('empresa_id', empresa_id)
        .or(`id.eq.${colaborador_id ?? '00000000-0000-0000-0000-000000000000'},telefone.eq.${telefone ?? '___'}`)
        .limit(1)
        .maybeSingle();
      if (alvoErr) throw alvoErr;
      const emailContato = [alvo?.email_corporativo, alvo?.email, alvo?.email_pessoal]
        .map((v) => (v ?? '').trim())
        .find((v) => v.length > 0);
      envio = await entregarWhatsappColaborador(admin, {
        empresaId: empresa_id,
        telefone: telefone ?? alvo?.whatsapp ?? alvo?.celular ?? alvo?.telefone ?? '',
        colaboradorId: alvo?.id ?? colaborador_id,
        email: emailContato,
        mensagem: mensagem!,
        requestId: crypto.randomUUID(),
      });
    }
    if (!envio.configured) {
      const logId = await registrarLog({
        status: 'failed',
        error_message: envio.errorMessage,
      }).catch(() => null);
      return new Response(
        JSON.stringify({ success: false, status: 'failed', log_id: logId, motivo: 'not_configured' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const status = envio.status;
    const mensagemIdExterno = envio.mensagemIdExterno;
    const errorMessage = envio.errorMessage;

    // Entrega à Evolution e persistência do log são desfechos independentes:
    // se o insert falhar depois de 'sent', a mensagem JÁ foi entregue — devolver
    // 500 aqui faria o cliente disparar o fallback wa.me e duplicar o envio.
    const logId = await registrarLog({ status, mensagem_id_externo: mensagemIdExterno, error_message: errorMessage })
      .catch((e) => {
        captureException(e);
        return null;
      });

    return new Response(
      JSON.stringify({ success: status === 'sent', status, log_id: logId, error: errorMessage }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    captureException(error);
    return createErrorResponse('Erro interno', 500, 'INTERNAL_SERVER_ERROR');
  }
});
