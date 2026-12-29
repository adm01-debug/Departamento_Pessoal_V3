// Edge `zapp-sync-identidades`: DP -> Zapp Web V2 (`external-send-message`).
//
// Por que existe: o Zapp resolve colaborador por e-mail/`collaborator_id` e
// grupo por `group_key` cadastrada em `external_groups`. Sem esse cadastro o
// envio responde `nenhum destinatario resolvido` e o RH nao tem como saber
// disso. Aqui o DP empurra o proprio dado (colaborador e grupo de trabalho sao
// dado dele) para o espelho do Zapp, que nao cadastra ninguem.
//
// Autenticacao: token do usuario + perfil admin/rh da empresa (`requireRh`).
// `empresa_id` no corpo; sem ele, sincroniza as empresas do usuario.
// Segredo do canal: `ZAPP_MENSAGENS_URL` e `ZAPP_MENSAGENS_SECRET` (env).
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { corsHeaders, createErrorResponse, createFieldErrorResponse, handlePreflight, validateRequest } from '../_shared/contract.ts';
import { uuidPg } from '../_shared/schemas/common.ts';
import { safePost } from '../_shared/safe-fetch.ts';
import { requireRh } from '../_shared/authz.ts';
import { sanitizarErro } from '../_shared/sanitize.ts';
import { getCorsHeaders } from '../_shared/contract.ts';
import {
  emBlocos,
  lerRecibo,
  montarGrupo,
  montarLote,
  PROJETO_NO_ZAPP,
  type ColaboradorOrigem,
  type GrupoOrigem,
} from './payload.ts';

/** Sem `empresa_id`, sincroniza todas as empresas do usuário. */
const BodySchema = z.object({ empresa_id: uuidPg('empresa_id deve ser um UUID').nullish() });

const COLUNAS_COLABORADOR =
  'id, nome_completo, email, email_corporativo, email_pessoal, whatsapp, celular, telefone, status, data_desligamento';

function json(body: unknown, status: number, req: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

async function postZapp(corpo: Record<string, unknown>, url: string, segredo: string): Promise<Response> {
  return await safePost(url, corpo, {
    tag: 'whatsapp',
    headers: { 'x-cron-secret': segredo },
    timeoutMs: 10_000,
  });
}

interface EmpresaResultado {
  empresa_id: string;
  colaboradores: { enviados: number; sem_email: string[]; falhas: string[] };
  grupos: { enviados: number; falhas: string[] };
}

async function sincronizarEmpresa(
  admin: SupabaseClient,
  empresaId: string,
  url: string,
  segredo: string,
): Promise<EmpresaResultado> {
  const resultado: EmpresaResultado = {
    empresa_id: empresaId,
    colaboradores: { enviados: 0, sem_email: [], falhas: [] },
    grupos: { enviados: 0, falhas: [] },
  };

  const { data: colaboradores, error: errColab } = await admin
    .from('colaboradores')
    .select(COLUNAS_COLABORADOR)
    .eq('empresa_id', empresaId);
  if (errColab) throw errColab;

  const { linhas, semEmail } = montarLote((colaboradores ?? []) as ColaboradorOrigem[]);
  resultado.colaboradores.sem_email = semEmail;
  for (const bloco of emBlocos(linhas)) {
    try {
      const res = await postZapp({ action: 'sync_collaborators', collaborators: bloco }, url, segredo);
      const recibo = lerRecibo(res.status, await res.text().catch(() => ''));
      if (recibo.ok) resultado.colaboradores.enviados += bloco.length;
      else resultado.colaboradores.falhas.push(recibo.motivo);
    } catch (e) {
      resultado.colaboradores.falhas.push(
        sanitizarErro(e instanceof Error ? e.message : 'falha de rede ao chamar o Zapp'),
      );
    }
  }

  const { data: times, error: errTimes } = await admin
    .from('times')
    .select('id, nome, grupo_key')
    .eq('empresa_id', empresaId);
  if (errTimes) throw errTimes;

  const grupos = (times ?? [])
    .map((t) => montarGrupo(t as GrupoOrigem))
    .filter((g): g is NonNullable<ReturnType<typeof montarGrupo>> => g !== null);

  for (const grupo of grupos) {
    try {
      const res = await postZapp({ action: 'upsert_group', ...grupo }, url, segredo);
      const recibo = lerRecibo(res.status, await res.text().catch(() => ''));
      if (recibo.ok) resultado.grupos.enviados += 1;
      else resultado.grupos.falhas.push(`${grupo.group_key}: ${recibo.motivo}`);
    } catch (e) {
      resultado.grupos.falhas.push(
        `${grupo.group_key}: ${sanitizarErro(e instanceof Error ? e.message : 'falha de rede ao chamar o Zapp')}`,
      );
    }
  }

  return resultado;
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return handlePreflight(req) ?? new Response('ok', { headers: corsHeaders });

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return createErrorResponse('Autenticacao obrigatoria', 401, 'UNAUTHORIZED', undefined, req);
  }

  const url = Deno.env.get('ZAPP_MENSAGENS_URL');
  const segredo = Deno.env.get('ZAPP_MENSAGENS_SECRET');
  // Falha fechada: sem canal configurado nada e sincronizado e o erro diz por que.
  if (!url || !segredo) {
    return createErrorResponse(
      'Canal do Zapp nao configurado (ZAPP_MENSAGENS_URL/ZAPP_MENSAGENS_SECRET)',
      503,
      'CANAL_NAO_CONFIGURADO',
      undefined,
      req,
    );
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
    return createErrorResponse('Sessao invalida', 401, 'UNAUTHORIZED', undefined, req);
  }
  const userId = userData.user.id;

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: entrada, errorResponse } = await validateRequest(req, BodySchema);
  if (errorResponse) return errorResponse;
  const empresaPedida = entrada!.empresa_id ?? null;

  let empresas: string[];
  if (empresaPedida) {
    const authz = await requireRh(admin, userId, empresaPedida, req);
    if (authz.denied) return authz.denied;
    empresas = [empresaPedida];
  } else {
    const { data, error } = await admin.rpc('get_user_scope_empresas', { _user_id: userId });
    if (error) throw error;
    const doUsuario = ((data ?? []) as Array<{ get_user_scope_empresas?: string } | string>)
      .map((r) => (typeof r === 'string' ? r : r.get_user_scope_empresas ?? ''))
      .filter((id) => id.length > 0);
    if (doUsuario.length === 0) {
      return createFieldErrorResponse('empresa_id', 'Informe a empresa: usuario sem empresa vinculada', req);
    }
    // Todas as empresas dele, nunca uma em que ele nao e RH.
    for (const empresaId of doUsuario) {
      const authz = await requireRh(admin, userId, empresaId, req);
      if (authz.denied) return authz.denied;
    }
    empresas = doUsuario;
  }

  const resultados: EmpresaResultado[] = [];
  for (const empresaId of empresas) {
    resultados.push(await sincronizarEmpresa(admin, empresaId, url, segredo));
  }

  const comFalha = resultados.some(
    (r) => r.colaboradores.falhas.length > 0 || r.grupos.falhas.length > 0,
  );
  return json({ ok: !comFalha, project: PROJETO_NO_ZAPP, empresas: resultados }, comFalha ? 207 : 200, req);
}

if (import.meta.main) serve(handler);
