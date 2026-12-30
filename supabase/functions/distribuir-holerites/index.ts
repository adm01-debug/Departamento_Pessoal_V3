import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { corsHeaders, createErrorResponse, createValidationErrorResponse, parseJsonBody, enforceOrigin, handlePreflight } from '../_shared/contract.ts';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { requireRh } from '../_shared/authz.ts';
import { logRpcError } from '../_shared/rpc-error-logging.ts';
import { avaliarDistribuicao } from './distribuicao.ts';
import { emLotes, lerTodasAsPaginas, TAMANHO_PAGINA } from './lote.ts';
import { sendEmailResend } from '../_shared/outboundDelivery.ts';
import { entregarWhatsappColaborador } from '../_shared/canalWhatsapp.ts';
import { limiteLease, podeReivindicar, type LinhaClaimavel } from './claim.ts';
import { deveRetentar, erroComTentativa, motivoOriginal } from './retentativa.ts';
import {
  beginIdempotency,
  completeIdempotency,
  extractIdempotencyKey,
  failIdempotency,
} from '../_shared/idempotency.ts';


/**
 * distribuir-holerites
 * Distribui holerites de uma folha em massa por múltiplos canais (portal, email, whatsapp).
 * - Autenticação obrigatória.
 * - Autorização: usuário deve pertencer à empresa da folha (via user_empresas).
 * - Idempotente: reprocessa apenas canais/holerites ainda não distribuídos.
 */
// Etapa 200 do QA (ER-29): id da reserva acessível ao catch externo.
/** Canais aceitos pela distribuição (os demais são descartados, não recusados). */
const CANAIS_PERMITIDOS = ['portal', 'email', 'whatsapp'] as const;

const DistribuirBody = z
  .object({
    folha_id: z.string().uuid('folha_id deve ser um UUID'),
    canais: z.array(z.string()).optional(),
  })
  .passthrough();

let idemId: string | null = null;
let clienteAdmin: SupabaseClient | null = null;

/**
 * QA 193: reserva a linha antes de falar com o provedor. O UPDATE condicional
 * devolve a linha so para uma invocacao; qualquer outra (ou o reprocessamento
 * concorrente) recebe conjunto vazio e nao envia. Le as colunas primeiro para
 * respeitar `podeReivindicar` e so entao grava — o lease e `updated_at` porque
 * o CHECK do banco nao tem o estado `enviando`.
 */
async function reivindicarDistribuicao(
  admin: SupabaseClient,
  id: string,
): Promise<boolean> {
  const { data: linha, error } = await admin
    .from('holerite_distribuicoes')
    .select('id, status, updated_at')
    .eq('id', id)
    .maybeSingle();
  if (error) {
    captureException(error, { fn: 'distribuir-holerites:claim', id });
    return false;
  }
  if (!linha) return false;
  const agora = new Date();
  if (!podeReivindicar(linha as LinhaClaimavel, agora)) return false;

  // `lt(updated_at, limite)` fecha a corrida entre a leitura e a escrita: se
  // outra invocacao reivindicou no meio do caminho, o lease dela e recente e o
  // filtro nao casa — so um UPDATE devolve linha.
  const { data: tomada, error: upErr } = await admin
    .from('holerite_distribuicoes')
    .update({ updated_at: agora.toISOString() })
    .eq('id', id)
    .eq('status', 'enfileirado')
    .lt('updated_at', limiteLease(agora))
    .select('id');
  if (upErr) {
    captureException(upErr, { fn: 'distribuir-holerites:claim-update', id });
    return false;
  }
  return (tomada ?? []).length === 1;
}

serve(async (req: Request): Promise<Response> => {
  idemId = null;
  clienteAdmin = null;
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
  if (!rl.allowed) return rateLimitResponse(rl);

  const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
  if (_pe) return _pe;

  // QA 206: `folha_id` ia como string livre para uma consulta por id — um valor
  // malformado virava "folha não encontrada" em vez de dizer qual campo está
  // errado. `.passthrough()` mantém `idempotency_key`, que o helper de
  // idempotência ainda precisa ler do corpo.
  const parsed = DistribuirBody.safeParse(_pb);
  if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
  const body = parsed.data;

  const folhaId = body.folha_id.trim();
  const canais = body.canais?.length
    ? body.canais.filter((c): c is (typeof CANAIS_PERMITIDOS)[number] =>
        (CANAIS_PERMITIDOS as readonly string[]).includes(c))
    : ['portal'];

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  clienteAdmin = admin;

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
  const authz = await requireRh(admin, userId, folha.empresa_id);
  if (authz.denied) return authz.denied;

  // Etapa 312: a policy `holerites_self_read` só entrega holerite de folha
  // fechada/paga. Distribuir antes disso avisa o colaborador e ele não consegue
  // abrir — então a guarda precisa existir aqui também, e não só no banco.
  // Antes da idempotência: recusa não deve queimar a chave.
  const distribuivel = avaliarDistribuicao(folha.status);
  if (!distribuivel.permitido) {
    return createErrorResponse(distribuivel.motivo, 409, 'PAYROLL_NOT_CLOSED');
  }

  // Idempotência transacional — evita distribuições duplicadas em rajada
  const idemKey = extractIdempotencyKey(req, body);
  const idem = await beginIdempotency(admin, {
    endpoint: 'distribuir-holerites',
    key: idemKey,
    requestBody: { folha_id: folhaId, canais: [...canais].sort() },
    empresaId: folha.empresa_id,
    userId,
  });
  idemId = idem.id ?? null;
  if (idem.replay) return idem.replay;
  if (idem.conflict) return idem.conflict;

  // Busca holerites da folha — paginada (Etapa 192 / ER-11): sem `range` a
  // folha inteira vinha numa consulta só.
  let hErr: unknown = null;
  const holerites = await lerTodasAsPaginas<{ id: string; colaborador_id: string; colaborador_nome: string }>(
    async (de, ate) => {
      const { data, error } = await admin
        .from('holerites')
        .select('id, colaborador_id, colaborador_nome')
        .eq('folha_id', folhaId)
        .order('id', { ascending: true })
        .range(de, ate);
      if (error) { hErr = error; return []; }
      return (data ?? []) as Array<{ id: string; colaborador_id: string; colaborador_nome: string }>;
    },
    TAMANHO_PAGINA,
  ).catch((e) => { hErr = e; return []; });
  if (hErr) {
    // QA-036: a mensagem do Postgres cita constraint/coluna — vai para o log.
    logRpcError(hErr, { rpcName: 'distribuir-holerites:holerites', userId, empresaId: folha.empresa_id, statusCode: 500 });
    return createErrorResponse('Falha ao carregar holerites', 500, 'DB_ERROR');
  }
  if (!holerites?.length) {
    return createErrorResponse('Nenhum holerite encontrado', 404, 'NOT_FOUND');
  }

  // Já distribuídos (idempotência)
  const { data: jaDist, error: jaDistErr } = await admin
    .from('holerite_distribuicoes')
    .select('id, holerite_id, colaborador_id, canal, status, erro')
    .eq('folha_id', folhaId)
    .in('canal', canais);
  // Sem saber o que já foi, o holerite iria de novo para todos.
  if (jaDistErr) throw jaDistErr;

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

  // Dreno real dos canais assincronos: e-mail (Resend) e WhatsApp (Evolution)
  // saem na mesma invocacao; cada linha sai de 'enfileirado' para
  // 'enviado'/'falhou' com o motivo persistido. Tambem reprocessa linhas
  // 'enfileirado' de invocacoes antigas.
  //
  // QA 193 (ER-11): o e-mail tem `idempotencyKey` propria, mas a Evolution API
  // nao tem chave de idempotencia — reprocessar 'enfileirado' sem trava
  // reenviaria a mesma mensagem. Por isso o claim e atomico no banco ANTES de
  // chamar o provedor: o `update` casa por `id` + status/idade e so quem tiver
  // devolvido a linha pode enviar. O CHECK da tabela so aceita
  // enviado/falhou/enfileirado (nao existe 'enviando'), entao o lease e
  // `updated_at`: o claim toca `updated_at` (trigger `...updated_at_column`)
  // e tira a linha da janela de quem chegar depois.
  const pendentes: Array<{ id: string; canal: string; colaborador_id: string; holerite_id: string; erro?: string | null; retentativa?: boolean }> = [
    ...(distIns ?? []).filter((d) => d.canal !== 'portal'),
    ...(jaDist ?? []).filter((d) => d.status === 'enfileirado' && d.canal !== 'portal'),
    // QA-240 (TR-21): as que falharam voltam para a fila até o teto de
    // tentativas. Antes, `falhou` nunca era retentada e o colaborador ficava
    // sem o holerite para sempre.
    ...(jaDist ?? [])
      .filter((d) => deveRetentar(d))
      .map((d) => ({ ...d, retentativa: true })),
  ];

  const entregas: Record<string, { enviados: number; falhas: number }> = {};
  if (pendentes.length) {
    const colabIds = [...new Set(pendentes.map((p) => p.colaborador_id))];
    const { data: contatos, error: contatosErr } = await admin
      .from('colaboradores')
      .select('id, nome_completo, email, email_corporativo, email_pessoal, whatsapp, celular, telefone')
      .in('id', colabIds);
    if (contatosErr) throw contatosErr;
    const contatoPorId = new Map((contatos ?? []).map((c) => [c.id, c]));
    const nomePorHolerite = new Map(holerites.map((h) => [h.id, h.colaborador_nome]));

    const primeiroValido = (...vals: Array<string | null | undefined>): string | null => {
      for (const v of vals) {
        const t = (v ?? '').trim();
        if (t) return t;
      }
      return null;
    };

    await emLotes(pendentes, async (p) => {
      // QA-240: linha `falhou` volta para `enfileirado` com a tentativa contada
      // no próprio `erro` (não existe coluna de tentativas). O motivo anterior
      // é preservado até o próximo envio sobrescrevê-lo.
      if (p.retentativa) {
        const { error: reErr } = await admin
          .from('holerite_distribuicoes')
          .update({ status: 'enfileirado', erro: erroComTentativa(p.erro) })
          .eq('id', p.id)
          .eq('status', 'falhou');
        if (reErr) {
          captureException(reErr, { fn: 'distribuir-holerites:retentativa', id: p.id });
          return;
        }
      }
      // Claim atomico: so segue quem conseguiu reivindicar a linha.
      if (!(await reivindicarDistribuicao(admin, p.id))) return;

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
          const envio = await entregarWhatsappColaborador(admin, {
            empresaId: folha.empresa_id,
            telefone,
            colaboradorId: p.colaborador_id,
            email: primeiroValido(contato?.email_corporativo, contato?.email, contato?.email_pessoal) ?? undefined,
            mensagem,
            // Chave estável: repetir o ciclo não manda o holerite duas vezes
            // (o ledger do Zapp devolve `duplicate`).
            requestId: `dp-holerite/${p.id}`,
          });
          if (envio.status !== 'sent') {
            status = 'falhou';
            erro = envio.errorMessage ?? null;
          }
        }
      }

      const bucket = (entregas[p.canal] ??= { enviados: 0, falhas: 0 });
      if (status === 'enviado') bucket.enviados++; else bucket.falhas++;

      const { error: upErr } = await admin
        .from('holerite_distribuicoes')
        .update({
          status,
          // QA-240: `enviado` limpa o motivo; `falhou` mantém a contagem de
          // tentativas para o próximo ciclo não recomeçar do zero.
          erro: status === 'enviado' ? null : erroComTentativa(erro ?? p.erro),
        })
        .eq('id', p.id);
      if (upErr) {
        captureException(upErr, { fn: 'distribuir-holerites:update', canal: p.canal });
      }
    });
  }

  const successBody = {
    ok: true,
    total: holerites.length,
    novos: inserts.length,
    ja_distribuidos: existentes.size,
    canais,
    folha_id: folhaId,
    entregas,
  };
  await completeIdempotency(admin, idem.id, 200, successBody);
  return new Response(
    JSON.stringify(successBody),
    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
  );
  } catch (e) {
    captureException(e);
    if (idemId && clienteAdmin) {
      try { await failIdempotency(clienteAdmin, idemId); } catch { /* preserva o erro original */ }
    }
    return createErrorResponse('Erro interno. Nenhuma nova distribuição ficou bloqueada — verifique os holerites antes de repetir.', 500, 'INTERNAL_SERVER_ERROR');
  }
});

