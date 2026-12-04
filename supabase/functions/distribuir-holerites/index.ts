import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { corsHeaders, createErrorResponse, parseJsonBody, enforceOrigin, handlePreflight } from '../_shared/contract.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { requireRh } from '../_shared/authz.ts';
import { logRpcError } from '../_shared/rpc-error-logging.ts';
import { avaliarDistribuicao } from './distribuicao.ts';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';
import { sendEmailResend, sendWhatsappEvolution } from '../_shared/outboundDelivery.ts';


/**
 * distribuir-holerites
 * Distribui holerites de uma folha em massa por múltiplos canais (portal, email, whatsapp).
 * - Autenticação obrigatória.
 * - Autorização: usuário deve pertencer à empresa da folha (via user_empresas).
 * - Idempotente: reprocessa apenas canais/holerites ainda não distribuídos.
 */
serve(async (req: Request): Promise<Response> => {
  const __pf = handlePreflight(req); if (__pf) return __pf;
  const __og = enforceOrigin(req); if (__og) return __og;try {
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

  const rlClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
  const rl = await checkRateLimit(rlClient, { key: `distribuir-holerites:${userId}`, limit: 5, windowSec: 60 });
  if (!rl.allowed) return rateLimitResponse(rl, req);

  const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
  if (_pe) return _pe;
  const body = _pb as { folha_id?: string; canais?: string[] };

  const folhaId = String(body.folha_id ?? '').trim();
  const canais = Array.isArray(body.canais) && body.canais.length
    ? body.canais.filter((c) => ['portal', 'email', 'whatsapp'].includes(c))
    : ['portal'];

  if (!folhaId) return createErrorResponse('folha_id obrigatório', 400, 'BAD_REQUEST');

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Autoriza acesso à folha pela empresa
  const { data: folha, error: folhaErr } = await admin
    .from('folhas_pagamento')
    .select('id, empresa_id, competencia, status')
    .eq('id', folhaId)
    .maybeSingle();
  if (folhaErr || !folha) {
    return createErrorResponse('Folha não encontrada', 404, 'NOT_FOUND');
  }

  // Distribuir holerites dispara e-mail/portal com PII de toda a folha:
  // é ato de RH, não de qualquer pessoa vinculada à empresa.
  const authz = await requireRh(admin, userId, folha.empresa_id, req);
  if (authz.denied) return authz.denied;

  // Etapa 312: a policy `holerites_self_read` só entrega holerite de folha
  // fechada/paga. Distribuir antes disso avisa o colaborador e ele não consegue
  // abrir — então a guarda precisa existir aqui também, e não só no banco.
  const distribuivel = avaliarDistribuicao(folha.status);
  if (!distribuivel.permitido) {
    return createErrorResponse(distribuivel.motivo, 409, 'PAYROLL_NOT_CLOSED');
  }

  // Busca holerites da folha
  const { data: holerites, error: hErr } = await admin
    .from('holerites')
    .select('id, colaborador_id, colaborador_nome')
    .eq('folha_id', folhaId);
  if (hErr) {
    // QA-036: a mensagem do Postgres cita constraint/coluna — vai para o log.
    logRpcError(hErr, { rpcName: 'distribuir-holerites:holerites', userId, empresaId: folha.empresa_id, statusCode: 500 });
    return createErrorResponse('Falha ao carregar holerites', 500, 'DB_ERROR');
  }
  if (!holerites?.length) {
    return createErrorResponse('Nenhum holerite encontrado', 404, 'NOT_FOUND');
  }

  // Já distribuídos (idempotência)
  const { data: jaDist } = await admin
    .from('holerite_distribuicoes')
    .select('id, holerite_id, colaborador_id, canal, status')
    .eq('folha_id', folhaId)
    .in('canal', canais);

  const existentes = new Set(
    (jaDist ?? [])
      .filter((d) => d.status === 'enviado' || d.status === 'enfileirado')
      .map((d) => `${d.holerite_id}::${d.canal}`)
  );

  const inserts: Array<Record<string, unknown>> = [];
  const notifs: Array<Record<string, unknown>> = [];

  for (const h of holerites) {
    for (const canal of canais) {
      const key = `${h.id}::${canal}`;
      if (existentes.has(key)) continue;
      inserts.push({
        folha_id: folhaId,
        holerite_id: h.id,
        colaborador_id: h.colaborador_id,
        canal,
        status: 'enfileirado',
        distribuido_por: userId,
      });
      if (canal === 'portal') {
        notifs.push({
          empresa_id: folha.empresa_id,
          tipo: 'holerite_disponivel',
          titulo: `Holerite ${folha.competencia} disponível`,
          mensagem: `Olá ${h.colaborador_nome}, seu holerite da competência ${folha.competencia} está disponível.`,
          entidade_tipo: 'holerite',
          entidade_id: h.id,
          data_referencia: `${folha.competencia}-01`,
        });
      }
    }
  }

  // Claim immediately before the first possible write. Read/validation
  // failures above therefore remain safely retryable with the same key.
  const idemKey = extractIdempotencyKey(req, body);
  const idem = await beginIdempotency(admin, {
    endpoint: 'distribuir-holerites',
    key: idemKey,
    requestBody: { folha_id: folhaId, canais: [...canais].sort() },
    empresaId: folha.empresa_id,
    userId,
    request: req,
  });
  if (idem.replay) return idem.replay;
  if (idem.conflict) return idem.conflict;

  if (inserts.length === 0) {
    const replayBody = { ok: true, novos: 0, ja_distribuidos: existentes.size, total: holerites.length };
    await completeIdempotency(admin, idem.id, 200, replayBody);
    return new Response(
      JSON.stringify(replayBody),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { data: distIns, error: distErr } = await admin
    .from('holerite_distribuicoes')
    .insert(inserts)
    .select('id, canal, colaborador_id, holerite_id');
  if (distErr) {
    await failIdempotency(admin, idem.id);
    logRpcError(distErr, { rpcName: 'distribuir-holerites:distribuicoes', userId, empresaId: folha.empresa_id, statusCode: 500 });
    return createErrorResponse('Falha ao registrar a distribuição', 500, 'DB_ERROR');
  }

  // Marca portal como enviado imediatamente (canal síncrono)
  const idsPortal = (distIns ?? []).filter((d) => d.canal === 'portal').map((d) => d.id);
  if (idsPortal.length) {
    await admin
      .from('holerite_distribuicoes')
      .update({ status: 'enviado' })
      .in('id', idsPortal);
  }

  if (notifs.length) {
    await admin.from('notificacoes').insert(notifs);
  }

  // Dreno real dos canais assíncronos: e-mail (Resend) e WhatsApp (Evolution)
  // saem na mesma invocação; cada linha sai de 'enfileirado' para
  // 'enviado'/'falhou' com o motivo persistido — nada fica enfileirado para
  // sempre. Também reprocessa linhas 'enfileirado' de invocações antigas.
  const pendentes: Array<{ id: string; canal: string; colaborador_id: string; holerite_id: string }> = [
    ...(distIns ?? []).filter((d) => d.canal !== 'portal'),
    ...(jaDist ?? []).filter(
      (d) => d.status === 'enfileirado' && d.canal !== 'portal',
    ),
  ];

  const entregas: Record<string, { enviados: number; falhas: number }> = {};
  if (pendentes.length) {
    const colabIds = [...new Set(pendentes.map((p) => p.colaborador_id))];
    const { data: contatos } = await admin
      .from('colaboradores')
      .select('id, nome_completo, email, email_corporativo, email_pessoal, whatsapp, celular, telefone')
      .in('id', colabIds);
    const contatoPorId = new Map((contatos ?? []).map((c) => [c.id, c]));
    const nomePorHolerite = new Map(holerites.map((h) => [h.id, h.colaborador_nome]));

    const primeiroValido = (...vals: Array<string | null | undefined>): string | null => {
      for (const v of vals) {
        const t = (v ?? '').trim();
        if (t) return t;
      }
      return null;
    };

    await Promise.all(pendentes.map(async (p) => {
      const contato = contatoPorId.get(p.colaborador_id);
      const nome = nomePorHolerite.get(p.holerite_id) ?? contato?.nome_completo ?? 'colaborador(a)';
      const mensagem = `Olá ${nome}, seu holerite da competência ${folha.competencia} está disponível no portal do colaborador.`;
      let status = 'enviado';
      let erro: string | null = null;

      if (p.canal === 'email') {
        const destinatario = primeiroValido(contato?.email, contato?.email_corporativo, contato?.email_pessoal);
        if (!destinatario) {
          status = 'falhou';
          erro = 'sem_email';
        } else {
          const envio = await sendEmailResend({
            to: destinatario,
            subject: `Holerite ${folha.competencia} disponível`,
            text: mensagem,
            idempotencyKey: `holerite-dist/${p.id}`,
          });
          if (!envio.ok) {
            status = 'falhou';
            erro = envio.error;
          }
        }
      } else {
        const telefone = primeiroValido(contato?.whatsapp, contato?.celular, contato?.telefone);
        if (!telefone) {
          status = 'falhou';
          erro = 'sem_telefone';
        } else {
          const envio = await sendWhatsappEvolution(admin, {
            empresaId: folha.empresa_id,
            telefone,
            mensagem,
          });
          if (envio.status !== 'sent') {
            status = 'falhou';
            erro = envio.errorMessage;
          }
        }
      }

      const bucket = (entregas[p.canal] ??= { enviados: 0, falhas: 0 });
      if (status === 'enviado') bucket.enviados++; else bucket.falhas++;

      const { error: upErr } = await admin
        .from('holerite_distribuicoes')
        .update({ status, erro })
        .eq('id', p.id);
      if (upErr) {
        captureException(upErr, { fn: 'distribuir-holerites:update', canal: p.canal });
      }
    }));
  }

  const successBody = {
    ok: true,
    total: holerites.length,
    novos: inserts.length,
    ja_distribuidos: existentes.size,
    canais,
    entregas,
    folha_id: folhaId,
  };
  await completeIdempotency(admin, idem.id, 200, successBody);
  return new Response(
    JSON.stringify(successBody),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
  } catch (e) {
    captureException(e);
    return createErrorResponse('Erro interno', 500, 'INTERNAL_SERVER_ERROR');
  }
});
