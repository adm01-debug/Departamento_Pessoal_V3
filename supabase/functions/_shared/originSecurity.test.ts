import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import {
  ehAmbienteLocal,
  enforceOrigin,
  getCorsHeaders,
  handlePreflight,
  origensExtrasPermitidas,
} from './contract.ts';
import { hasValidServiceSecret, isCsrfEnforced, verifyCsrf } from './csrf.ts';

const CANONICAL_ORIGIN = 'https://departamento-pessoal-v3.vercel.app';
const WRONG_LEGACY_ORIGIN = 'https://sistema-dp.lovable.app';
const UNCONFIGURED_PREVIEW =
  'https://id-preview--6b75936b-47df-442a-8778-2840c71d84af.lovable.app';

function request(method: string, origin?: string, headers: HeadersInit = {}): Request {
  const merged = new Headers(headers);
  if (origin !== undefined) merged.set('origin', origin);
  return new Request('https://functions.example.test/endpoint', { method, headers: merged });
}

Deno.test('origin gate permite somente a origem canônica explícita', () => {
  assertEquals(enforceOrigin(request('POST', CANONICAL_ORIGIN)), null);
  assertEquals(enforceOrigin(request('POST', WRONG_LEGACY_ORIGIN))?.status, 403);
  assertEquals(enforceOrigin(request('POST', UNCONFIGURED_PREVIEW))?.status, 403);
});

Deno.test('origin gate bloqueia prefixo/sufixo malicioso e aceita server-to-server', () => {
  const malicious = `${CANONICAL_ORIGIN}.evil.example`;
  assertEquals(enforceOrigin(request('POST', malicious))?.status, 403);
  assertEquals(enforceOrigin(request('POST')), null);
});

Deno.test('CORS ecoa a origem canônica e nega preflight legado', () => {
  assertEquals(
    getCorsHeaders(request('GET', CANONICAL_ORIGIN))['Access-Control-Allow-Origin'],
    CANONICAL_ORIGIN,
  );
  assertEquals(handlePreflight(request('OPTIONS', CANONICAL_ORIGIN))?.status, 204);
  assertEquals(handlePreflight(request('OPTIONS', WRONG_LEGACY_ORIGIN))?.status, 403);
});

Deno.test('CSRF permite origem canônica e bloqueia domínio legado/preview', async () => {
  assertEquals((await verifyCsrf(request('POST', CANONICAL_ORIGIN))).ok, true);
  assertEquals((await verifyCsrf(request('POST', WRONG_LEGACY_ORIGIN))).ok, false);
  assertEquals((await verifyCsrf(request('POST', UNCONFIGURED_PREVIEW))).ok, false);
});

Deno.test('CSRF usa igualdade de origin, não comparação por prefixo', async () => {
  const malicious = `${CANONICAL_ORIGIN}.evil.example/path`;
  assertEquals((await verifyCsrf(request('POST', undefined, { referer: malicious }))).ok, false);
});

Deno.test('CSRF exige origem em mutação', async () => {
  assertEquals((await verifyCsrf(request('POST'))).ok, false);
  assertEquals((await verifyCsrf(request('GET'))).ok, true);
});

// Regressão do incidente de 09/12/2026: a SPA da Vercel chama `*.supabase.co`
// (origem diferente), então o cookie `csrf_token` — emitido na origem do app —
// nunca acompanha a requisição. `src/lib/csrf.ts` manda o header em toda
// chamada; com o par exigido fora do modo enforce, TODA leitura virava 403
// "CSRF: token mismatch". Sem `CSRF_DOUBLE_SUBMIT=enforce` o header não é
// comparado.
Deno.test('CSRF sem enforce ignora header sem cookie (origem cruzada)', async () => {
  Deno.env.delete('CSRF_DOUBLE_SUBMIT');

  const headerSemCookie = request('POST', CANONICAL_ORIGIN, { 'x-csrf-token': 'header-token' });
  assertEquals((await verifyCsrf(headerSemCookie)).ok, true);

  const cookieSemHeader = request('POST', CANONICAL_ORIGIN, { cookie: 'csrf_token=token-x' });
  assertEquals((await verifyCsrf(cookieSemHeader)).ok, true);
});

Deno.test('rota de serviço (etapa 306) só abre com o segredo dedicado', () => {
  assertEquals(hasValidServiceSecret('segredo-abc', 'segredo-abc'), true);
  assertEquals(hasValidServiceSecret('segredo-abd', 'segredo-abc'), false);
  assertEquals(hasValidServiceSecret('segredo-abc', ''), false);
  assertEquals(hasValidServiceSecret('', ''), false);
  assertEquals(hasValidServiceSecret('', 'segredo-abc'), false);
});

// Etapa 306: o coletor de ponto chama sem navegador e sem cookie. O segredo
// dedicado substitui o CSRF apenas nesse ramo; sem ele, o caminho de navegador
// continua exigindo o token de duplo envio.
function isServiceCall(headers: HeadersInit, expected: string | undefined): boolean {
  const requestHeaders = new Headers(headers);
  return hasValidServiceSecret(requestHeaders.get('x-point-service-secret') ?? '', expected ?? '');
}

Deno.test('etapa 306: coletor autenticado por segredo dispensa CSRF', () => {
  const envDoProjeto = 'segredo-do-coletor-123';
  assertEquals(isServiceCall({ 'x-point-service-secret': envDoProjeto }, envDoProjeto), true);
  assertEquals(isServiceCall({ 'x-point-service-secret': 'outro' }, envDoProjeto), false);
  assertEquals(isServiceCall({}, envDoProjeto), false);
});

Deno.test('etapa 306: sem POINT_COLLECTOR_SECRET o ramo de servico nao existe', () => {
  assertEquals(isServiceCall({ 'x-point-service-secret': 'qualquer' }, undefined), false);
  assertEquals(isServiceCall({ 'x-point-service-secret': 'qualquer' }, ''), false);
  assertEquals(isServiceCall({ 'x-point-service-secret': 'qualquer' }, '   '), false);
});

Deno.test('CSRF_DOUBLE_SUBMIT=off mantém duplo envio opcional', async () => {
  Deno.env.delete('CSRF_DOUBLE_SUBMIT');
  assertEquals(isCsrfEnforced(), false);
  assertEquals((await verifyCsrf(request('POST', CANONICAL_ORIGIN))).ok, true);
});

Deno.test('CSRF_DOUBLE_SUBMIT=enforce exige token em mutação de navegador', async () => {
  Deno.env.set('CSRF_DOUBLE_SUBMIT', 'enforce');
  try {
    assertEquals(isCsrfEnforced(), true);

    const semToken = await verifyCsrf(request('POST', CANONICAL_ORIGIN));
    assertEquals(semToken.ok, false);
    assertEquals(semToken.response?.status, 403);
    assertEquals((await semToken.response!.json()).code, 'CSRF_TOKEN_MISSING');

    const soHeader = await verifyCsrf(
      request('POST', CANONICAL_ORIGIN, { 'x-csrf-token': 'abc' }),
    );
    assertEquals(soHeader.ok, false);

    const divergente = await verifyCsrf(
      request('POST', CANONICAL_ORIGIN, { cookie: 'csrf_token=abc', 'x-csrf-token': 'abcX' }),
    );
    assertEquals(divergente.ok, false);

    const parCompleto = await verifyCsrf(
      request('POST', CANONICAL_ORIGIN, { cookie: 'csrf_token=abc', 'x-csrf-token': 'abc' }),
    );
    assertEquals(parCompleto.ok, true);

    // Chamada server-to-server (sem Origin/Referer) já é recusada pelo ramo de
    // origem; a exigência de token não muda isso nem introduz novo caminho.
    assertEquals((await verifyCsrf(request('POST'))).ok, false);
  } finally {
    Deno.env.delete('CSRF_DOUBLE_SUBMIT');
  }
});

// ── QA 057: variáveis de conveniência não podem afrouxar o CORS ─────────────
Deno.test('modo local exige sinal positivo de ambiente', () => {
  const prod = {
    supabaseUrl: 'https://frjbfeamybqsejlvmqbl.supabase.co',
    supabaseEnv: '',
    dpEnv: '',
  };
  // Definir EXTRA_ALLOWED_LOCAL_PORTS não muda nada aqui: a decisão só olha
  // SUPABASE_ENV/DP_ENV e a URL do projeto.
  assertEquals(ehAmbienteLocal(prod), false);
  assertEquals(ehAmbienteLocal({ ...prod, dpEnv: 'production' }), false);
  assertEquals(ehAmbienteLocal({ ...prod, supabaseEnv: 'local' }), true);
  assertEquals(ehAmbienteLocal({ ...prod, dpEnv: 'local' }), true);
  assertEquals(
    ehAmbienteLocal({ ...prod, supabaseUrl: 'http://127.0.0.1:54321' }),
    true,
  );
});

Deno.test('EXTRA_ALLOWED_ORIGINS só vale fora de produção', () => {
  assertEquals(origensExtrasPermitidas(''), false);
  assertEquals(origensExtrasPermitidas('production'), false);
  assertEquals(origensExtrasPermitidas('local'), true);
  assertEquals(origensExtrasPermitidas('staging'), true);
  assertEquals(origensExtrasPermitidas('test'), true);
});
