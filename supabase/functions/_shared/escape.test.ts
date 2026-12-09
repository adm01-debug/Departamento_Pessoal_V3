import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { escapeCsvField, escapeHtml } from './escape.ts';

Deno.test('escapeHtml cobre os cinco caracteres perigosos', () => {
  assertEquals(escapeHtml(`<a & "b">'c'`), '&lt;a &amp; &quot;b&quot;&gt;&#39;c&#39;');
});

Deno.test('escapeHtml nao escapa duas vezes o que ja veio escapado', () => {
  // O texto de entrada e escapado uma vez; `&amp;` vira `&amp;amp;`, como em
  // qualquer escape correto — quem chama nao deve passar texto ja escapado.
  assertEquals(escapeHtml('&amp;'), '&amp;amp;');
});

Deno.test('escapeHtml trata null, undefined e numero', () => {
  assertEquals(escapeHtml(null), '');
  assertEquals(escapeHtml(undefined), '');
  assertEquals(escapeHtml(0), '0');
});

Deno.test('escapeCsvField cerca so quando precisa', () => {
  assertEquals(escapeCsvField('Joao'), 'Joao');
  assertEquals(escapeCsvField('Silva, Joao'), '"Silva, Joao"');
  assertEquals(escapeCsvField('diz "oi"'), '"diz ""oi"""');
  assertEquals(escapeCsvField('linha1\nlinha2'), '"linha1\nlinha2"');
  assertEquals(escapeCsvField('com\rcr'), '"com\rcr"');
});

Deno.test('escapeCsvField nao trata HTML', () => {
  // HTML nao precisa de cerca em CSV — e o motivo de os dois escapes existirem.
  assertEquals(escapeCsvField('<b>&</b>'), '<b>&</b>');
  assertEquals(escapeCsvField(null), '');
  assertEquals(escapeCsvField({ a: 1 }), '"{""a"":1}"');
});
