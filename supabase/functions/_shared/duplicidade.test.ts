/**
 * QA 142 — o tratamento de violação de unicidade é o que transforma o duplo
 * clique em resposta idempotente em vez de erro cru de constraint.
 */
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { ehViolacaoDeUnicidade, UNIQUE_VIOLATION } from './duplicidade.ts';

Deno.test('23505 é reconhecido como violação de unicidade', () => {
  assertEquals(ehViolacaoDeUnicidade({ code: '23505', message: 'duplicate key' }), true);
  assertEquals(UNIQUE_VIOLATION, '23505');
});

Deno.test('outros códigos do Postgres NÃO são tratados como duplicata', () => {
  assertEquals(ehViolacaoDeUnicidade({ code: '23503' }), false); // FK
  assertEquals(ehViolacaoDeUnicidade({ code: '23514' }), false); // CHECK
  assertEquals(ehViolacaoDeUnicidade({ code: '42P01' }), false); // tabela ausente
});

Deno.test('erro sem código ou não-objeto não vira duplicata', () => {
  assertEquals(ehViolacaoDeUnicidade(null), false);
  assertEquals(ehViolacaoDeUnicidade(undefined), false);
  assertEquals(ehViolacaoDeUnicidade('23505'), false);
  assertEquals(ehViolacaoDeUnicidade(new Error('Falha ao gerar guia FGTS')), false);
});

Deno.test('é preciso ser 23505 exatamente (string), não numérico', () => {
  assertEquals(ehViolacaoDeUnicidade({ code: 23505 }), false);
});
