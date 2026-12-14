// Contrato de borda: o corpo aceito pela função é só `{ acao: 'listar' }`, sem
// campo extra (.strict()) e sem outro valor de `acao` — exercitado direto no
// schema, sem rede e sem banco (mesmo padrão de admissao-publica/contract_test.ts
// e webhook/contract_test.ts).
import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { CorpoSchema } from './index.ts';

Deno.test('aceita o corpo único válido', () => {
  const resultado = CorpoSchema.safeParse({ acao: 'listar' });
  assertEquals(resultado.success, true);
});

Deno.test('recusa outra ação', () => {
  const resultado = CorpoSchema.safeParse({ acao: 'executar' });
  assertEquals(resultado.success, false);
});

Deno.test('recusa campo extra no corpo', () => {
  const resultado = CorpoSchema.safeParse({ acao: 'listar', id: 'p-1' });
  assertEquals(resultado.success, false);
});

Deno.test('recusa corpo vazio', () => {
  const resultado = CorpoSchema.safeParse({});
  assertEquals(resultado.success, false);
});
