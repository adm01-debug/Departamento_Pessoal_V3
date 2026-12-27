// Edge function: auth-login — server-side brute-force protection (H20).
//
// Centralises Supabase email/password login so that lockout checks are
// enforced before Supabase Auth is ever invoked — closing the bypass window
// that exists when the React UI calls signInWithPassword() directly.
//
// Flow:
//  1. IP-level rate limit (30 req / 5 min) via _shared/rateLimit — anonymous
//  2. Account lockout check (5 failures / 15 min) via SECURITY DEFINER RPC
//  3. Forward email+password to Supabase Auth REST API
//  4. Record attempt outcome in public.login_attempts (only credential refusals count as failures)
//  5. Return token on success / 429 or 401 on failure / 503 when Auth itself fails

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.112.4';
import { z } from 'https://deno.land/x/zod@v3.23.8/mod.ts';
import { getCorsHeaders, createErrorResponse, parseJsonBody, createValidationErrorResponse } from '../_shared/contract.ts';
import { safeFetch } from '../_shared/safe-fetch.ts';
import { checkRateLimit, rateLimitResponse, exigirBancoDePie } from '../_shared/rateLimit.ts';
import { getClientIp } from '../_shared/clientIp.ts';
import { captureException } from '../_shared/sentry.ts';
import { parseLockoutState } from './lockoutContract.ts';
import { ehRecusaDeCredencial } from './falhaDoAuth.ts';

const BodySchema = z.object({
  email: z.string().email().max(254).toLowerCase(),
  password: z.string().min(1).max(128),
  // Cloudflare Turnstile — opcional, ativado quando TURNSTILE_SECRET_KEY
  // está configurada. Sem a env, o campo é ignorado (comportamento atual).
  turnstileToken: z.string().max(4096).optional(),
});

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
// Projetos migrados para signing keys expõem SUPABASE_PUBLISHABLE_KEY;
// os antigos, SUPABASE_ANON_KEY. Aceitar ambos evita apikey vazia no /auth/v1.
const ANON_KEY =
  Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? '';

const IP_RATE_LIMIT = 30;       // requests per window
const IP_WINDOW_SEC = 5 * 60;   // 5 minutes

serve(async (req: Request): Promise<Response> => {
  // CORS por requisição: a spec exige eco exato do Origin (um valor fixo
  // quebraria o preview e qualquer domínio permitido que não fosse o primeiro).
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return createErrorResponse('Método não permitido', 405, 'METHOD_NOT_ALLOWED', undefined, req);
  }

  const ip = getClientIp(req);

  // Admin client (service-role) for lockout checks and attempt recording.
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // 1. IP-level rate limit — anonymous, no auth required.
    const ipKey = `login:ip:${ip}`;
    const ipRL = await checkRateLimit(admin, { key: ipKey, limit: IP_RATE_LIMIT, windowSec: IP_WINDOW_SEC });
    // Fail-closed: sem banco nao ha freio compartilhado entre isolates.
    const bancoIndisponivel = exigirBancoDePie(ipRL, req);
    if (bancoIndisponivel) return bancoIndisponivel;
    if (!ipRL.allowed) return rateLimitResponse(ipRL, req);

    // 2. Parse and validate request body.
    const { body: pb, errorResponse } = await parseJsonBody(req);
    if (errorResponse) return errorResponse;
    const parsed = BodySchema.safeParse(pb ?? {});
    if (!parsed.success) return createValidationErrorResponse(parsed.error, req);
    const { email, password, turnstileToken } = parsed.data;

    // Turnstile (CAPTCHA) — verificação server-side. Só ativa quando a
    // secret está configurada; ausente, o login segue o fluxo atual.
    const turnstileSecret = Deno.env.get('TURNSTILE_SECRET_KEY');
    if (turnstileSecret) {
      if (!turnstileToken) {
        return createErrorResponse('Verificação de segurança necessária', 403, 'CAPTCHA_REQUIRED', undefined, req);
      }
      // QA-214: a chamada rodava sem AbortController — com a Cloudflare lenta,
      // a função de LOGIN segurava a conexão até o limite da plataforma. Timeout
      // de 5s; estourou → mesmo 403 de Turnstile recusado (fail-closed, o login
      // não é liberado).
      let outcome: { success?: boolean } | null = null;
      try {
        const verify = await safeFetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ secret: turnstileSecret, response: turnstileToken, remoteip: ip }),
          timeoutMs: 5_000,
          tag: 'turnstile',
        });
        outcome = await verify.json().catch(() => null) as { success?: boolean } | null;
      } catch (e) {
        console.warn('[auth-login] Turnstile indisponível:', e instanceof Error ? e.message : String(e));
      }
      if (!outcome?.success) {
        return createErrorResponse('Falha na verificação de segurança', 403, 'CAPTCHA_FAILED', undefined, req);
      }
    }

    // 3. Per-email rate limit — more granular than IP (catches credential stuffing).
    const emailKey = `login:email:${email}`;
    const emailRL = await checkRateLimit(admin, { key: emailKey, limit: 10, windowSec: IP_WINDOW_SEC });
    const bancoIndisponivelEmail = exigirBancoDePie(emailRL, req);
    if (bancoIndisponivelEmail) return bancoIndisponivelEmail;
    if (!emailRL.allowed) return rateLimitResponse(emailRL, req);

    // 4. Account lockout check (5 failures in 15 min → lockout escalonado).
    // Segurança fail-closed: prosseguir quando a RPC estiver ausente transforma
    // uma indisponibilidade de banco em bypass de força bruta.
    const { data: lockout, error: lockoutErr } = await admin.rpc('check_account_lockout', { p_email: email });
    if (lockoutErr) {
      console.error('[auth-login] check_account_lockout indisponível:', lockoutErr.message);
      await captureException(new Error(`check_account_lockout falhou: ${lockoutErr.message}`), { function: 'auth-login' });
      return createErrorResponse(
        'Proteção de login temporariamente indisponível. Tente novamente.',
        503,
        'LOGIN_PROTECTION_UNAVAILABLE',
        undefined,
        req,
      );
    }
    const lockoutState = parseLockoutState(lockout);
    if (!lockoutState) {
      console.error('[auth-login] check_account_lockout retornou formato inválido');
      await captureException(new Error('check_account_lockout retornou formato inválido'), { function: 'auth-login' });
      return createErrorResponse(
        'Proteção de login temporariamente indisponível. Tente novamente.',
        503,
        'LOGIN_PROTECTION_UNAVAILABLE',
        undefined,
        req,
      );
    }
    if (lockoutState.isLocked) {
      const lockedUntil = lockoutState.lockedUntil;
      return new Response(
        JSON.stringify({
          success: false,
          error: lockedUntil
            ? `Conta bloqueada até ${new Date(lockedUntil).toLocaleTimeString('pt-BR')}.`
            : 'Conta temporariamente bloqueada por excesso de tentativas.',
          code: 'ACCOUNT_LOCKED',
          locked_until: lockedUntil,
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 5. Forward to Supabase Auth REST API.
    // Usamos o cliente oficial em vez de fetch manual: ele resolve o endpoint
    // de auth corretamente dentro do runtime das edge functions (o fetch direto
    // para SUPABASE_URL/auth/v1 estava travando até o timeout, derrubando 100%
    // dos logins com 500 "Erro interno").
    const authClient = createClient(SUPABASE_URL, ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authErr } = await authClient.auth.signInWithPassword({
      email,
      password,
    });
    const success = !authErr && !!authData?.session?.access_token;

    // Falha do serviço de login: 503, sem gravar tentativa.
    if (!success && !ehRecusaDeCredencial(authErr)) {
      console.error('[auth-login] serviço de login falhou:', authErr?.status, authErr?.code, authErr?.name);
      await captureException(new Error(`serviço de login falhou: ${authErr?.status ?? 'sem status'} ${authErr?.code ?? ''}`), {
        function: 'auth-login',
      });
      return createErrorResponse(
        'Login temporariamente indisponível. Tente novamente em instantes.',
        503,
        'LOGIN_SERVICE_UNAVAILABLE',
        undefined,
        req,
      );
    }

    // Nunca repassar authErr.message ao cliente — mensagens distintas
    // revelam se o e-mail existe (enumeração de usuários).
    const errorMessage = 'Credenciais inválidas';


    // 6. Persist outcome before answering. A background thenable can be
    // cancelled when the Edge request ends, silently disabling lockout again.
    const { error: recordAttemptErr } = await admin.rpc('record_login_attempt', {
      p_email: email,
      p_success: success,
      p_ip: ip,
    });
    if (recordAttemptErr) {
      console.error('[auth-login] record_login_attempt indisponível:', recordAttemptErr.message);
      await captureException(new Error(`record_login_attempt falhou: ${recordAttemptErr.message}`), {
        function: 'auth-login',
      });
      return createErrorResponse(
        'Proteção de login temporariamente indisponível. Tente novamente.',
        503,
        'LOGIN_PROTECTION_UNAVAILABLE',
        undefined,
        req,
      );
    }

    if (!success) {
      return new Response(
        JSON.stringify({ success: false, error: errorMessage, code: 'INVALID_CREDENTIALS' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    return new Response(
      JSON.stringify({ success: true, session: authData.session }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    // Diagnóstico: sem esta linha o 500 era opaco e impossível de rastrear.
    console.error('[auth-login] falha inesperada:', (err as Error)?.name, (err as Error)?.message, (err as Error)?.stack);
    await captureException(err, { function: 'auth-login' });
    return createErrorResponse('Erro interno', 500, 'INTERNAL_SERVER_ERROR', undefined, req);
  }
});
