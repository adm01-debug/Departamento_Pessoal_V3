// Testes do helper getClientIp — invariante: o IP vem de cf-connecting-ip e, na
// falta, do PRIMEIRO item de x-forwarded-for. O último item é um proxy interno
// que muda a cada chamada e não pode virar chave de rate limit.
// Executa com Deno: `deno test supabase/functions/_shared/clientIp.test.ts --no-check`
import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { getClientIp } from './clientIp.ts';

function req(headers: Record<string, string>): Request {
  return new Request('https://edge.test/fn', { headers });
}

Deno.test('getClientIp: duas chamadas da mesma pessoa por proxies diferentes dão o mesmo IP', () => {
  const a = req({ 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '203.0.113.9,203.0.113.9, 99.82.164.10' });
  const b = req({ 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '203.0.113.9,203.0.113.9, 13.248.121.20' });
  assertEquals(getClientIp(a), '203.0.113.9');
  assertEquals(getClientIp(b), getClientIp(a));
});

Deno.test('getClientIp: sem cf-connecting-ip usa o primeiro item, nunca o proxy do fim', () => {
  assertEquals(getClientIp(req({ 'x-forwarded-for': '203.0.113.9, 99.82.164.10' })), '203.0.113.9');
});

Deno.test('getClientIp: XFF de um elemento funciona', () => {
  assertEquals(getClientIp(req({ 'x-forwarded-for': '198.51.100.7' })), '198.51.100.7');
});

Deno.test('getClientIp: x-real-ip sozinho não é aceito', () => {
  assertEquals(getClientIp(req({ 'x-real-ip': '7.7.7.7' })), 'unknown');
});

Deno.test('getClientIp: headers vazios → unknown', () => {
  assertEquals(getClientIp(req({ 'cf-connecting-ip': ' ', 'x-forwarded-for': '   ' })), 'unknown');
  assertEquals(getClientIp(req({})), 'unknown');
});
