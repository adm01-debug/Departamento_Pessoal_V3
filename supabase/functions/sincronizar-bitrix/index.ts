import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'npm:zod@3.23.8';
import { verifyCsrf } from '../_shared/csrf.ts';
import { captureException } from '../_shared/sentry.ts';
import { corsHeaders, createErrorResponse, parseJsonBody } from '../_shared/contract.ts';
import { safeFetch } from '../_shared/safe-fetch.ts';
import { assertPublicHttpsUrl, UnsafeUrlError } from '../_shared/ssrf-guard.ts';
import { sanitizarErro } from '../_shared/sanitize.ts';
import { podeGerirRh } from '../_shared/authz.ts';

// Etapa 213 do plano (IN-24): `empresaId` era opcional e, sem ele, a busca da
// config era `.limit(1)` sem `eq` nem `order` — o Postgres devolvia QUALQUER
// linha de `bitrix24_config` e os upserts gravavam colaboradores e
// departamentos dentro da empresa dessa linha. Tenant obrigatório, fail-closed.
const BodySchema = z.object({
  action: z.enum(['sync_departamentos', 'sync_colaboradores', 'sync_cargos', 'sync_all', 'status']),
  empresaId: z.string({ required_error: 'EMPRESA_OBRIGATORIA' }).uuid({ message: 'EMPRESA_OBRIGATORIA' }),
});

// QA-040: o webhook do Bitrix24 carrega o token na propria URL
// (`.../rest/<id>/<TOKEN>/`), e safeFetch poe a URL na mensagem de erro. Toda
// mensagem de erro daqui passa por sanitizarErro antes de ir para o log
// (`bitrix24_sync_logs.detalhes`) ou para a resposta HTTP.
function mensagemErro(e: unknown): string {
  return sanitizarErro(e instanceof Error ? e.message : 'unknown');
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Method not allowed' }, 405);

  const csrf = await verifyCsrf(req);
  if (!csrf.ok) return csrf.response!;

  try {
    // 1) Auth obrigatório
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ')) {
      return jsonResponse({ success: false, error: 'Autenticação obrigatória' }, 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return jsonResponse({ success: false, error: 'Sessão inválida' }, 401);
    const userId = userData.user.id;

    // 2) Somente admins podem disparar sync (integração cross-tenant)
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: isAdm } = await admin.rpc('is_admin', { _user_id: userId });
    if (!isAdm) return jsonResponse({ success: false, error: 'Apenas admins podem sincronizar Bitrix24' }, 403);

    // 3) Validação Zod
    const { body: _pb, errorResponse: _pe } = await parseJsonBody(req);
    if (_pe) return _pe;
    const raw = _pb;
    const parsed = BodySchema.safeParse(raw);
    if (!parsed.success) {
      return jsonResponse({ success: false, error: 'Payload inválido', details: parsed.error.flatten() }, 400);
    }
    const { action, empresaId } = parsed.data;

    // 4) Tenant scope obrigatório — quem sincroniza escreve colaboradores e
    // departamentos, então exige papel de RH/admin NA empresa escolhida.
    if (!(await podeGerirRh(admin, userId, empresaId))) {
      return jsonResponse({ success: false, error: 'Sem acesso a esta empresa' }, 403);
    }

    const { checkRateLimit, rateLimitResponse } = await import('../_shared/rateLimit.ts');
    const rl = await checkRateLimit(admin, { key: `bitrix:${userId}`, limit: 10, windowSec: 60 });
    if (!rl.allowed) return rateLimitResponse(rl, req);

    // 5) Buscar config Bitrix — sempre da empresa pedida, nunca "a primeira
    // linha da tabela" (etapa 213/IN-24).
    const { data: config, error: cfgErr } = await admin
      .from('bitrix24_config')
      .select('*')
      .eq('empresa_id', empresaId)
      .maybeSingle();

    if (cfgErr) throw cfgErr;
    if (!config) {
      return jsonResponse({ success: false, error: 'BITRIX_NAO_CONFIGURADO' }, 404);
    }
    if (!config.habilitado) {
      return jsonResponse({ success: false, error: 'Integração Bitrix24 não está habilitada' }, 400);
    }
    if (!config.webhook_url) {
      return jsonResponse({ success: false, error: 'URL do webhook Bitrix24 não configurada' }, 400);
    }
    // E50-37: revalida no consumo, não só na gravação — a config pode ter
    // sido escrita antes deste guard existir, ou editada fora do app.
    try {
      await assertPublicHttpsUrl(config.webhook_url);
    } catch (e) {
      if (e instanceof UnsafeUrlError) {
        return jsonResponse({ success: false, error: 'URL do webhook Bitrix24 aponta para um destino não permitido' }, 400);
      }
      throw e;
    }

    if (action === 'status') {
      return jsonResponse({
        success: true,
        data: {
          habilitado: config.habilitado,
          webhook_configurado: !!config.webhook_url,
          sync_departamentos: config.sync_departamentos,
          sync_colaboradores: config.sync_colaboradores,
          sync_cargos: config.sync_cargos,
          ultima_execucao: config.ultima_execucao,
          proxima_execucao: config.proxima_execucao,
        },
      });
    }

    const results: Record<string, unknown> = { timestamp: new Date().toISOString() };
    let totalProcessed = 0, totalErrors = 0, totalSuccess = 0;

    if ((action === 'sync_departamentos' || action === 'sync_all') && config.sync_departamentos) {
      try {
        const resp = await safeFetch(`${config.webhook_url}/department.get`, {
          timeoutMs: 8_000,
          tag: 'webhook',
        });
        if (!resp.ok) throw new Error(`Bitrix API error: ${resp.status}`);
        const bitrixData = await resp.json();
        const departments = bitrixData.result || [];
        for (const dept of departments) {
          // E50-34/35: onConflict alinhado ao índice único real (empresa_id,
          // nome) — 'nome' sozinho não tinha constraint nenhuma, então o
          // upsert original falhava sempre em runtime. `empresa_id` também
          // faltava no payload: sem ele o departamento não era vinculado a
          // nenhum tenant.
          const { error } = await admin.from('departamentos').upsert({
            nome: dept.NAME, ativo: dept.ACTIVE === 'Y', empresa_id: config.empresa_id,
          }, { onConflict: 'empresa_id,nome' });
          if (error) totalErrors++; else totalSuccess++;
          totalProcessed++;
        }
        results.departamentos = { processed: departments.length };
      } catch (e: unknown) {
        results.departamentos = { error: mensagemErro(e) };
        // Conta como processado-e-falho: sem isso, uma falha antes do loop de
        // itens (ex. webhook fora do ar) deixava totalProcessed em 0 e o
        // status final saía 207 (falha parcial) para um caso de falha total.
        totalErrors++;
        totalProcessed++;
      }
    }

    if ((action === 'sync_colaboradores' || action === 'sync_all') && config.sync_colaboradores) {
      try {
        const resp = await safeFetch(`${config.webhook_url}/user.get?ACTIVE=true`, {
          timeoutMs: 8_000,
          tag: 'webhook',
        });
        if (!resp.ok) throw new Error(`Bitrix API error: ${resp.status}`);
        const bitrixData = await resp.json();
        const users = bitrixData.result || [];
        for (const user of users) {
          const { error } = await admin.from('colaboradores').upsert({
            nome_completo: `${user.NAME} ${user.LAST_NAME}`.trim(),
            email: user.EMAIL,
            empresa_id: config.empresa_id,
            // Item integracoe-0313: o enum do banco é minúsculo; 'Ativo' fazia
            // o upsert falhar (ou gravava valor fora do domínio).
            status: 'ativo',
            matricula: `BX-${user.ID}`,
            departamento: user.UF_DEPARTMENT ? 'Bitrix Sync' : 'Geral',
          }, { onConflict: 'empresa_id,email' });
          if (error) totalErrors++; else totalSuccess++;
          totalProcessed++;
        }
        results.colaboradores = { processed: users.length };
      } catch (e: unknown) {
        results.colaboradores = { error: mensagemErro(e) };
        totalErrors++;
        totalProcessed++;
      }
    }

    if ((action === 'sync_cargos' || action === 'sync_all') && config.sync_cargos) {
      try {
        // O Bitrix24 não tem entidade "cargo": o dado vive em WORK_POSITION
        // (POSITION) de cada usuário. Coletamos os valores distintos dos
        // usuários ativos — o mesmo payload de user.get já usado acima.
        const resp = await safeFetch(`${config.webhook_url}/user.get?ACTIVE=true`, {
          timeoutMs: 8_000,
          tag: 'webhook',
        });
        if (!resp.ok) throw new Error(`Bitrix API error: ${resp.status}`);
        const bitrixData = await resp.json();
        const users = bitrixData.result || [];
        const nomes = new Set<string>();
        for (const user of users) {
          const nome = String(user.WORK_POSITION ?? user.POSITION ?? '').trim();
          if (nome) nomes.add(nome);
        }

        // `cargos` não tem unique em (empresa_id, nome) — o upsert do PostgREST
        // falharia com "no unique constraint". Resolvemos por lookup: atualiza
        // o existente (reativando) ou insere um novo.
        const { data: existentes } = await admin
          .from('cargos')
          .select('id,nome')
          .eq('empresa_id', config.empresa_id);
        const porNome = new Map<string, string>(
          (existentes ?? []).map((c: { id: string; nome: string }) => [c.nome, c.id]),
        );

        for (const nome of nomes) {
          const idExistente = porNome.get(nome);
          const { error } = idExistente
            ? await admin.from('cargos').update({ ativo: true }).eq('id', idExistente)
            : await admin.from('cargos').insert({ nome, ativo: true, empresa_id: config.empresa_id });
          if (error) totalErrors++; else totalSuccess++;
          totalProcessed++;
        }
        results.cargos = { processed: nomes.size };
      } catch (e: unknown) {
        results.cargos = { error: mensagemErro(e) };
        totalErrors++;
        totalProcessed++;
      }
    }

    // Log + audit
    await admin.from('bitrix24_sync_logs').insert({
      tipo: action,
      direcao: 'bitrix_to_local',
      registros_processados: totalProcessed,
      registros_sucesso: totalSuccess,
      registros_erro: totalErrors,
      detalhes: results,
    });

    await admin.from('audit_log').insert({
      tabela: 'bitrix24_sync_logs', registro_id: 'sync', acao: 'SYSTEM_ACTION',
      user_id: userId,
      dados_novos: { evento: 'SYNC', action, totals: { totalProcessed, totalSuccess, totalErrors }, empresa_id: empresaId ?? null },
    });

    await admin.from('bitrix24_config').update({
      ultima_execucao: new Date().toISOString(),
    }).eq('id', config.id);

    // E50-36: `success:true` mentia quando havia falha parcial — a UI
    // mostrava "Sincronização concluída" mesmo com registros não gravados.
    // 207 = sucesso parcial (RFC 4918), mantém o corpo estável para os
    // callers que já leem `data.totals`.
    const allFailed = totalProcessed > 0 && totalSuccess === 0;
    const partialFailure = totalErrors > 0;
    return jsonResponse(
      {
        success: !partialFailure,
        data: { ...results, totals: { processed: totalProcessed, success: totalSuccess, errors: totalErrors } },
      },
      allFailed ? 502 : partialFailure ? 207 : 200,
    );
  } catch (error: unknown) {
    // A excecao crua carrega a URL do webhook (com o token) na mensagem e no
    // stack: o Sentry/console recebe uma versao ja saneada pelo mesmo motivo.
    const sanitized = error instanceof Error ? sanitizarErro(error.message) : 'Unknown error';
    captureException(new Error(sanitized), { fn: 'sincronizar-bitrix' });
    // IN-25: so a frase generica vai ao cliente; `sanitized` fica no Sentry.
    return createErrorResponse(
      'Erro interno na sincronizacao com o Bitrix24',
      500,
      'INTERNAL_ERROR',
      undefined,
      req,
    );
  }
});
