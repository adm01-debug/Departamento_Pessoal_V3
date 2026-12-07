import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { escapeCsvField, escapeHtml } from './escape.ts';

Deno.test('escapeHtml escapa os cinco caracteres perigosos', () => {
  assertEquals(escapeHtml('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  assertEquals(escapeHtml('a & b'), 'a &amp; b');
  assertEquals(escapeHtml("d'Arc"), 'd&#39;Arc');
});

Deno.test('escapeHtml nao escapa duas vezes o mesmo texto', () => {
  assertEquals(escapeHtml(escapeHtml('<b>')), '&amp;lt;b&amp;gt;');
});

Deno.test('escapeHtml trata null/undefined como string vazia', () => {
  assertEquals(escapeHtml(null), '');
  assertEquals(escapeHtml(undefined), '');
  assertEquals(escapeHtml(0), '0');
  assertEquals(escapeHtml(false), 'false');
});

Deno.test('escapeCsvField nao mexe em valor simples', () => {
  assertEquals(escapeCsvField('Joao'), 'Joao');
  assertEquals(escapeCsvField(42), '42');
  assertEquals(escapeCsvField(null), '');
});

Deno.test('escapeCsvField poe aspas quando ha virgula, aspas ou quebra de linha', () => {
  assertEquals(escapeCsvField('Silva, Joao'), '"Silva, Joao"');
  assertEquals(escapeCsvField('diz "oi"'), '"diz ""oi"""');
  assertEquals(escapeCsvField('linha1\nlinha2'), '"linha1\nlinha2"');
});

Deno.test('escapeCsvField serializa objeto em JSON e o cita (tem aspas)', () => {
  assertEquals(escapeCsvField({ a: 1 }), '"{""a"":1}"');
  assertEquals(escapeCsvField('&'), '&');
  assertEquals(escapeHtml('&'), '&amp;');
});
