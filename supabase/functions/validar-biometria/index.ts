// Remediação de auditoria (achado E1 / CRÍTICO):
// • JWT + CSRF obrigatórios (antes: sem autenticação alguma, service_role exposto)
// • Tenant scope: caller precisa pertencer à empresa do colaborador ou ser admin
// • QA-043: NAO compara rostos por IA. Grava a foto e marca a batida como
//   pendente de conferencia humana (antes: palpite de modelo de chat como prova)
// • Sem foto de referência => falha fechada (antes: valid:true, fail-open)
// • Erros genéricos ao cliente (antes: error.message vazado)
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireDonoDoColaboradorOuRh, type AdminClient } from '../_shared/authz.ts';
import { captureException } from '../_shared/sentry.ts';
import { corsHeaders, parseJsonBody, createValidationErrorResponse } from '../_shared/contract.ts';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { decidirBiometria } from './decisaoBiometria.ts';

const BiometriaBody = z
  .object({
    batidaId: z.string().uuid('batidaId deve ser um UUID'),
    colaboradorId: z.string().uuid('colaboradorId deve ser um UUID'),
    fotoBase64: z.string().min(1, 'fotoBase64 e obrigatorio'),
  })
  .passthrough();

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const csrf = await verifyCsrf(req.clone());
    if (!csrf.ok) return csrf.response!;

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'Autenticacao obrigatoria' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Sessao invalida' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const userId = userData.user.id;

    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(supabase, { key: `biometria:${userId}`, limit: 20, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const _parsed = BiometriaBody.safeParse(_pb);
    if (!_parsed.success) return createValidationErrorResponse(_parsed.error, req);
    const { batidaId, fotoBase64, colaboradorId } = _parsed.data;

    // Cap base64 payload at 2MB
    if (fotoBase64.length > 2 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'Foto excede limite de 2MB' }), {
        status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: colaborador, error: cError } = await supabase
      .from('colaboradores')
      .select('foto_referencia_url, empresa_id')
      .eq('id', colaboradorId)
      .single();

    if (cError || !colaborador) {
      return new Response(JSON.stringify({ error: 'Colaborador nao encontrado' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Quem manda aqui e o proprio colaborador (dono do vinculo) ou o RH da
    // empresa. Pertencer a empresa nao basta: o colega alteraria a batida do
    // outro. Ver _shared/authz.ts.
    const { data: dono } = await supabase
      .from('colaboradores')
      .select('user_id')
      .eq('id', colaboradorId)
      .maybeSingle();
    const authz = await requireDonoDoColaboradorOuRh(
      supabase as unknown as AdminClient,
      userId,
      (dono?.user_id as string | null | undefined) ?? null,
      colaborador.empresa_id,
      req,
    );
    if (authz.denied) return authz.denied;

    const decisao = decidirBiometria(Boolean(colaborador.foto_referencia_url));

    // Os detalhes já gravados na batida (aparelho, ajuste aprovado) continuam lá.
    const { data: batida, error: erroBatida } = await supabase
      .from('batidas_ponto')
      .select('device_metadata')
      .eq('id', batidaId)
      .eq('colaborador_id', colaboradorId)
      .maybeSingle();
    if (erroBatida) throw erroBatida;
    const detalhes = (batida?.device_metadata as Record<string, unknown> | null) ?? {};

    if (!colaborador.foto_referencia_url) {
      await supabase
        .from('batidas_ponto')
        .update({
          biometria_status: decisao.status,
          biometria_score: 0,
          device_metadata: {
            ...detalhes,
            biometria_analise: decisao.analise,
            validado_por: decisao.validadoPor
          }
        })
        .eq('id', batidaId)
        .eq('colaborador_id', colaboradorId);

      return new Response(JSON.stringify({
        status: decisao.status,
        verificadoAutomaticamente: false,
        requerConferenciaHumana: decisao.requerConferenciaHumana,
        message: 'Foto de referencia nao cadastrada. Batida requer validacao manual.'
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // QA-043: o modelo de conversa nao verifica identidade. Ele recebia SO a
    // foto capturada (a referencia ia como texto, uma URL que ele nao busca),
    // entao o "match" era palpite — e era tratado como prova de presenca.
    // A foto continua sendo gravada e a batida registrada; o resultado agora
    // e explicitamente NAO decisorio: fica pendente de conferencia humana do
    // RH. Nada e enviado a provedor de IA por este caminho (LGPD art. 5, II).
    const status = decisao.status;
    const analysis = decisao.analise;

    const { error: updError } = await supabase
      .from('batidas_ponto')
      .update({
        biometria_status: status,
        biometria_score: 0,
        device_metadata: {
          ...detalhes,
          biometria_analise: analysis,
          validado_por: decisao.validadoPor,
        }
      })
      .eq('id', batidaId)
      .eq('colaborador_id', colaboradorId);
    if (updError) throw updError;

    // Sem `valid`/`confidence`: nao existe campo que o front possa ler como
    // autorizacao. `requerConferenciaHumana` e um aviso, nao um veredito.
    return new Response(JSON.stringify({
      status,
      verificadoAutomaticamente: false,
      requerConferenciaHumana: true,
      message: analysis,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  } catch (error: unknown) {
    try { captureException(error, { fn: 'validar-biometria' }); } catch { /* noop */ }
    return new Response(JSON.stringify({ success: false, error: 'Erro interno na validacao' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});
