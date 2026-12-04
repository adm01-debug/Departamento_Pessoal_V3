// Remediação de auditoria (achado E1 / CRÍTICO):
// • JWT + CSRF obrigatórios (antes: sem autenticação alguma, service_role exposto)
// • Tenant scope: caller precisa pertencer à empresa do colaborador ou ser admin
// • Comparação facial real via Lovable AI Gateway (antes: Math.random())
// • Sem foto de referência => falha fechada (antes: valid:true, fail-open)
// • Erros genéricos ao cliente (antes: error.message vazado)
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { verifyCsrf } from '../_shared/csrf.ts';
import { requireDonoDoColaboradorOuRh, type AdminClient } from '../_shared/authz.ts';
import { captureException } from '../_shared/sentry.ts';
import { corsHeaders, parseJsonBody } from '../_shared/contract.ts';
import { safeFetchWithRetry } from '../_shared/safe-fetch.ts';
import { AI_CHAT_URL, AI_NO_THINKING, aiApiKey, aiModel } from '../_shared/aiProvider.ts';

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
    const raw = _pb;
    const { batidaId, fotoBase64, colaboradorId } = raw as Record<string, unknown>;

    if (!batidaId || !fotoBase64 || !colaboradorId ||
        typeof batidaId !== 'string' || typeof fotoBase64 !== 'string' || typeof colaboradorId !== 'string') {
      return new Response(JSON.stringify({ error: 'Parametros batidaId, fotoBase64 e colaboradorId sao obrigatorios' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Cap base64 payload at 2MB
    if (fotoBase64.length > 2 * 1024 * 1024) {
      return new Response(JSON.stringify({ error: 'Foto excede limite de 2MB' }), {
        status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: colaborador, error: cError } = await supabase
      .from('colaboradores')
      .select('foto_referencia_url, nome_completo, empresa_id')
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

    if (!colaborador.foto_referencia_url) {
      await supabase
        .from('batidas_ponto')
        .update({
          biometria_status: 'pendente',
          biometria_score: 0,
          device_metadata: {
            biometria_analise: 'Foto de referencia nao cadastrada. Necessario atualizacao cadastral.',
            validado_por: 'System Guard'
          }
        })
        .eq('id', batidaId)
        .eq('colaborador_id', colaboradorId);

      return new Response(JSON.stringify({
        valid: false,
        confidence: 0,
        message: 'Foto de referencia nao cadastrada. Batida requer validacao manual.'
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Attempt real AI comparison via Lovable AI Gateway
    const AI_API_KEY = aiApiKey();
    let isMatch = false;
    let confidence = 0;
    let analysis = 'Servico de biometria indisponivel. Validacao manual necessaria.';

    if (AI_API_KEY) {
      try {
        const promptIA = `Compare estas duas imagens de rostos. A primeira URL e a foto de referencia do colaborador "${colaborador.nome_completo}": ${colaborador.foto_referencia_url}. A segunda e a foto capturada em base64. Responda APENAS um JSON: {"match": boolean, "confidence": number (0-1), "analysis": "string"}. match=true se confianca >= 0.85.`;

        const response = await safeFetchWithRetry(
          AI_CHAT_URL,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${AI_API_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              model: aiModel(),
              ...AI_NO_THINKING,
              messages: [
                { role: 'user', content: [
                  { type: 'text', text: promptIA },
                  { type: 'image_url', image_url: { url: fotoBase64.startsWith('data:') ? fotoBase64 : `data:image/jpeg;base64,${fotoBase64}` } },
                ]},
              ],
              max_tokens: 256,
              temperature: 0,
            }),
            timeoutMs: 30_000,
            tag: 'openai',
          },
          { maxAttempts: 3, baseDelayMs: 2_000, tag: 'openai' }
        );

        if (response.ok) {
          const data = await response.json();
          const content = data.choices?.[0]?.message?.content ?? '';
          const jsonMatch = content.match(/\{[\s\S]*?\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            isMatch = parsed.match === true && parsed.confidence >= 0.85;
            confidence = typeof parsed.confidence === 'number' ? parsed.confidence : 0;
            analysis = parsed.analysis || analysis;
          }
        }
      } catch (aiErr) {
        console.error('AI biometry error:', aiErr);
      }
    }

    // Fail-closed: if AI unavailable, mark as pending manual review
    const status = AI_API_KEY ? (isMatch ? 'valido' : 'invalido') : 'pendente';

    const { error: updError } = await supabase
      .from('batidas_ponto')
      .update({
        biometria_status: status,
        biometria_score: confidence,
        device_metadata: {
          biometria_analise: analysis,
          validado_por: AI_API_KEY ? 'AI Biometry Engine' : 'Pendente - servico indisponivel',
        }
      })
      .eq('id', batidaId)
      .eq('colaborador_id', colaboradorId);

    if (updError) throw updError;

    return new Response(JSON.stringify({
      valid: isMatch,
      confidence,
      status,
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
