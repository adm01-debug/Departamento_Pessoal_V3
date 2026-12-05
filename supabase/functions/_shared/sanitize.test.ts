import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { sanitizarErro } from './sanitize.ts';

Deno.test('sanitizarErro remove o token do webhook Bitrix24', () => {
  const url = 'https://promo.bitrix24.com.br/rest/1/abc123secrettoken/department.get';
  const msg = `error sending request for url (${url})`;
  const limpo = sanitizarErro(msg);
  assert(!limpo.includes('abc123secrettoken'), limpo);
  assert(!limpo.includes('http'), limpo);
});

Deno.test('sanitizarErro corta em maxLen', () => {
  assertEquals(sanitizarErro('x'.repeat(500)).length, 300);
  assertEquals(sanitizarErro('x'.repeat(500), 10).length, 10);
});

Deno.test('sanitizarErro preserva texto sem URL', () => {
  assertEquals(sanitizarErro('Bitrix API error: 401'), 'Bitrix API error: 401');
});
