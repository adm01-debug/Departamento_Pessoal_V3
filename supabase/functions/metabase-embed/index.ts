/**
 * Endpoint /functions/v1/metabase-embed
 * Emite a URL assinada (JWT) de um dashboard do Metabase para o
 * componente `src/components/metabase/MetabaseEmbed.tsx`.
 *
 * Por que existe: o secret de assinatura do Metabase NÃO pode ir para o
 * navegador. `VITE_METABASE_SECRET_KEY` em `src/services/metabaseService.ts`
 * é lido do bundle e, por ser `VITE_*`, é público — a assinatura tem de ser
 * feita aqui, onde o secret fica em variável de ambiente do runtime.
 *
 * Autenticação: JWT Bearer (obrigatório).
 * Tenant scope: `user_belongs_to_empresa` (ou `is_admin`) antes de assinar.
 * Rate limit: 60 assinaturas/min por usuário.
 *
 * Sem configuração (METABASE_SITE_URL / METABASE_SECRET_KEY) o endpoint
 * responde 200 com `metabaseOk:false` — o componente cai no modo fallback e
 * mostra a mensagem em vez de um erro. Assim o deploy não quebra a tela por
 * falta da contratação do Metabase.
 */
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { corsHeaders, createErrorResponse } from '../_shared/contract.ts';
import { checkRateLimit, rateLimitResponse } from '../_shared/rateLimit.ts';
import { isConfiguredDashboard } from './dashboardAccess.ts';

const TTL_SEGUNDOS = 600;
const ID_MAXIMO = 10_000_000;

function base64Url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function assinarDashboard(
  siteUrl: string,
  secret: string,
  dashboardId: number,
  expiraEmSegundos: number,
): Promise<string> {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      resource: { dashboard: dashboardId },
      params: {},
      exp: Math.floor(Date.now() / 1000) + expiraEmSegundos,
    }),
  );
  const dados = `${header}.${payload}`;
  const chave = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const assinatura = await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(dados));
  return `${dados}.${base64Url(new Uint8Array(assinatura))}`;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== 'POST') return createErrorResponse('Método não permitido', 405, 'METHOD_NOT_ALLOWED');

  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return createErrorResponse('Autenticação obrigatória', 401, 'UNAUTHORIZED');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey || !anonKey) {
    return createErrorResponse('Configuração incompleta', 500, 'INTERNAL_ERROR');
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return createErrorResponse('Sessão inválida', 401, 'UNAUTHORIZED');
  }
  const userId = userData.user.id;

  let empresaId: string | undefined;
  let dashboardIdBruto: unknown;
  try {
    const body = await req.json();
    if (typeof body?.empresaId === 'string') empresaId = body.empresaId;
    dashboardIdBruto = body?.dashboardId;
  } catch { /* corpo inválido é tratado abaixo */ }

  if (!empresaId) return createErrorResponse('empresaId é obrigatório', 422, 'VALIDATION_ERROR');
  const dashboardId = Number(dashboardIdBruto);
  if (!Number.isInteger(dashboardId) || dashboardId <= 0 || dashboardId > ID_MAXIMO) {
    return createErrorResponse('dashboardId inválido', 422, 'VALIDATION_ERROR');
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [{ data: belongs }, { data: isAdm }] = await Promise.all([
    admin.rpc('user_belongs_to_empresa', { _user_id: userId, _empresa_id: empresaId }),
    admin.rpc('is_admin', { _user_id: userId }),
  ]);
  if (!belongs && !isAdm) return createErrorResponse('Sem acesso a esta empresa', 403, 'FORBIDDEN');

  const rl = await checkRateLimit(admin, {
    key: `metabase-embed:${userId}`,
    limit: 60,
    windowSec: 60,
  });
  if (!rl.allowed) return rateLimitResponse(rl, req);

  if (!isConfiguredDashboard(dashboardId)) {
    return createErrorResponse('Dashboard não habilitado para embed', 422, 'VALIDATION_ERROR');
  }

  const siteUrl = (Deno.env.get('METABASE_SITE_URL') ?? '').replace(/\/+$/, '');
  const secret = Deno.env.get('METABASE_SECRET_KEY') ?? '';
  if (!siteUrl || !secret) {
    return json({
      metabaseOk: false,
      dashboardId,
      message:
        'Metabase não configurado nesta instalação. Exibindo indicadores nativos do sistema.',
    });
  }

  const token = await assinarDashboard(siteUrl, secret, dashboardId, TTL_SEGUNDOS);
  return json({
    metabaseOk: true,
    dashboardId,
    dashboardUrl: `${siteUrl}/embed/dashboard/${token}`,
    token,
    expiresAt: new Date(Date.now() + TTL_SEGUNDOS * 1000).toISOString(),
  });
}

// Só sobe o servidor quando executado como função (não durante os testes):
// `import` de um módulo que chama `serve()` no topo fica com listen pendente e
// o runner do Deno reprova o arquivo.
if (import.meta.main) serve(handler);
