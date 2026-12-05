import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { validarIdTokenGovBr, type JwkRsa } from './idToken.ts';

const EMISSOR = 'https://sso.acesso.gov.br/';
const AUD = 'client-de-teste';
const NONCE = 'nonce-abc-123';

type Chave = { priv: CryptoKey; jwkPub: JwkRsa };
let cache: Chave | null = null;

async function chave(): Promise<Chave> {
  if (cache) return cache;
  const par = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const jwk = await crypto.subtle.exportKey('jwk', par.publicKey);
  cache = { priv: par.privateKey, jwkPub: { ...(jwk as JwkRsa), kid: 'rsa1', alg: 'RS256', use: 'sig' } };
  return cache;
}

function b64url(v: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(v));
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function emitir(claims: Record<string, unknown>, alg = 'RS256', chavePrivada?: CryptoKey): Promise<string> {
  const c = await chave();
  const header = { alg, typ: 'JWT', kid: 'rsa1' };
  const corpo = `${b64url(header)}.${b64url(claims)}`;
  const sig = await crypto.subtle.sign(
    { name: 'RSASSA-PKCS1-v1_5' },
    chavePrivada ?? c.priv,
    new TextEncoder().encode(corpo),
  );
  let bin = '';
  for (const b of new Uint8Array(sig)) bin += String.fromCharCode(b);
  return `${corpo}.${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

function claimsValidas(extra: Record<string, unknown> = {}): Record<string, unknown> {
  const agora = Math.floor(Date.now() / 1000);
  return { iss: EMISSOR, aud: AUD, exp: agora + 300, iat: agora, nonce: NONCE, sub: '12345678909', ...extra };
}

async function validar(token: string, nonce = NONCE) {
  const c = await chave();
  return await validarIdTokenGovBr(token, { jwks: [c.jwkPub], audiencia: AUD, emissor: EMISSOR, nonceEsperado: nonce });
}

Deno.test('QA-045: id_token valido passa e devolve claims', async () => {
  const r = await validar(await emitir(claimsValidas()));
  assertEquals(r.ok, true);
  if (r.ok) assertEquals(r.claims.sub, '12345678909');
});

Deno.test('QA-045: nonce divergente e recusado', async () => {
  const r = await validar(await emitir(claimsValidas({ nonce: 'outro-nonce' })));
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.erro.includes('nonce'), true);
});

Deno.test('QA-045: id_token sem nonce e recusado', async () => {
  const c = claimsValidas();
  delete c.nonce;
  const r = await validar(await emitir(c));
  assertEquals(r.ok, false);
});

Deno.test('QA-045: audiencia errada, emissor errado e expirado sao recusados', async () => {
  assertEquals((await validar(await emitir(claimsValidas({ aud: 'outro-cliente' })))).ok, false);
  assertEquals((await validar(await emitir(claimsValidas({ iss: 'https://evil.example/' })))).ok, false);
  const agora = Math.floor(Date.now() / 1000);
  assertEquals((await validar(await emitir(claimsValidas({ exp: agora - 600 })))).ok, false);
});

Deno.test('QA-045: assinatura com chave estranha e recusada', async () => {
  const outra = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const r = await validar(await emitir(claimsValidas(), 'RS256', outra.privateKey));
  assertEquals(r.ok, false);
  if (!r.ok) assertEquals(r.erro.includes('assinatura'), true);
});

Deno.test('QA-045: alg none e token malformado sao recusados', async () => {
  const algNone = `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(claimsValidas())}.`;
  assertEquals((await validar(algNone)).ok, false);
  assertEquals((await validarIdTokenGovBr('nao-e-um-jwt', { jwks: [], audiencia: AUD, emissor: EMISSOR, nonceEsperado: NONCE })).ok, false);
  assertEquals((await validarIdTokenGovBr(undefined, { jwks: [], audiencia: AUD, emissor: EMISSOR, nonceEsperado: NONCE })).ok, false);
});

Deno.test('QA-045: aud em lista contendo o client_id e aceito', async () => {
  const r = await validar(await emitir(claimsValidas({ aud: [AUD, 'outro'] })));
  assertEquals(r.ok, true);
});
