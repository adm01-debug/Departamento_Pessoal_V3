// MP-005: CSRF protection helper for state-changing Edge Functions.
// Strategy: double-submit cookie + Origin/Referer allowlist.
// Consumer pattern:
//   const csrf = await verifyCsrf(req);
//   if (!csrf.ok) return csrf.response;

import { ehAmbienteLocal, getCorsHeaders, origensExtrasPermitidas } from './contract.ts';

// Localhost only allowed when running Supabase locally (SUPABASE_URL points to localhost).
// QA-057: sinal POSITIVO de ambiente, igual ao contract.ts — nenhuma variável
// "de conveniência" liga o modo local só por existir.
const _dpEnv = Deno.env.get('DP_ENV') ?? '';
const IS_LOCAL_DEV = ehAmbienteLocal({
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  supabaseEnv: Deno.env.get('SUPABASE_ENV') ?? '',
  dpEnv: _dpEnv,
});

// EXTRA_ALLOWED_ORIGINS permite adicionar origens via env sem alterar código.
// Formato: lista separada por vírgulas, ex: "https://app.exemplo.com,https://staging.exemplo.com"
// QA-057: só vale em local/staging/test, mesma regra do contract.ts
// (`origensExtrasPermitidas`); em produção a variável é ignorada.
const _extraOrigins = origensExtrasPermitidas(_dpEnv)
  ? (Deno.env.get('EXTRA_ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)
  : [];

const ALLOWED_ORIGINS = [
  'https://departamento-pessoal-v3.vercel.app',
  ..._extraOrigins,
];

export interface CsrfResult {
  ok: boolean;
  response?: Response;
}

export const CSRF_COOKIE_NAME = 'csrf_token';
export const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * `CSRF_DOUBLE_SUBMIT=enforce` torna o token obrigatório em mutações vindas de
 * navegador (requisição com Origin/Referer de origem permitida). Chamadas
 * server-to-server (sem Origin/Referer) carregam `Authorization` de service_role
 * e segredo próprio (etapa 306) — exigir cookie de usuário delas quebraria cron
 * e integrações.
 */
export function isCsrfEnforced(): boolean {
  return (Deno.env.get('CSRF_DOUBLE_SUBMIT') ?? '').trim().toLowerCase() === 'enforce';
}

/**
 * Etapa 306 — a rota de serviço só entra quando a função tem segredo dedicado
 * configurado e o request prova a posse dele por igualdade em tempo constante.
 * Comparar contra env vazia nunca vale: sem o segredo, o caminho M2M não existe.
 */
export function hasValidServiceSecret(received: string, expected: string): boolean {
  const secret = expected.trim();
  if (!secret || !received) return false;
  return constantTimeEqual(received, secret);
}

function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const left = enc.encode(a);
  const right = enc.encode(b);
  let diff = left.length ^ right.length;
  const len = Math.max(left.length, right.length);
  for (let i = 0; i < len; i++) {
    diff |= (left[i] ?? 0) ^ (right[i] ?? 0);
  }
  return diff === 0;
}

/**
 * Verifies CSRF protection on state-changing requests (POST/PUT/PATCH/DELETE).
 * - GET/HEAD/OPTIONS bypass automatically.
 * - Requires Origin OR Referer header matching allowlist.
 * - Optionally verifies double-submit token when X-CSRF-Token header is used.
 */
export async function verifyCsrf(req: Request): Promise<CsrfResult> {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return { ok: true };
  }

  const origin = req.headers.get('origin') || '';
  const referer = req.headers.get('referer') || '';
  const source = origin || referer;

  if (!source) {
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ error: 'CSRF: missing Origin/Referer header' }),
        { status: 403, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
      ),
    };
  }

  try {
    const url = new URL(source);
    const host = url.hostname;
    const isAllowed =
      ALLOWED_ORIGINS.includes(url.origin) ||
      (IS_LOCAL_DEV && (host === 'localhost' || host === '127.0.0.1'));

    if (!isAllowed) {
      return {
        ok: false,
        response: new Response(
          JSON.stringify({ error: 'CSRF: origin not allowed', origin: host }),
          { status: 403, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
        ),
      };
    }
  } catch {
    return {
      ok: false,
      response: new Response(
        JSON.stringify({ error: 'CSRF: invalid Origin/Referer' }),
        { status: 403, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
      ),
    };
  }

  // Double-submit token: o cookie `csrf_token` nasce na origem da aplicação
  // (`src/lib/csrf.ts`) e o navegador só o envia de volta para a MESMA origem.
  // A SPA roda na Vercel e chama `*.supabase.co`, então o cookie nunca chega:
  // comparar cookie×header ali reprova 100% das chamadas com "token mismatch"
  // (403 em toda leitura de dados). O par só é exigido — e só é comparado —
  // quando CSRF_DOUBLE_SUBMIT=enforce; fora disso a defesa efetiva é a
  // allowlist de Origin acima somada ao Bearer do usuário.
  const csrfHeader = req.headers.get(CSRF_HEADER_NAME);
  if (isCsrfEnforced()) {
    if (!csrfHeader) {
      return {
        ok: false,
        response: new Response(
          JSON.stringify({ error: 'CSRF: missing double-submit token', code: 'CSRF_TOKEN_MISSING' }),
          { status: 403, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
        ),
      };
    }
    const cookie = req.headers.get('cookie') || '';
    const match = cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/);
    const cookieToken = match ? decodeURIComponent(match[1]) : null;
    if (!cookieToken) {
      return {
        ok: false,
        response: new Response(
          JSON.stringify({
            error: 'CSRF: csrf_token cookie ausente — double-submit exige requisição da mesma origem',
            code: 'CSRF_COOKIE_MISSING',
          }),
          { status: 403, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
        ),
      };
    }
    if (!constantTimeEqual(cookieToken, csrfHeader)) {
      return {
        ok: false,
        response: new Response(
          JSON.stringify({ error: 'CSRF: token mismatch' }),
          { status: 403, headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' } },
        ),
      };
    }
  }

  return { ok: true };
}

/** Generates a cryptographically random CSRF token (base64url, 32 bytes). */
export function generateCsrfToken(): string {
  const buf = new Uint8Array(32);
  crypto.getRandomValues(buf);
  return btoa(String.fromCharCode(...buf))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}
