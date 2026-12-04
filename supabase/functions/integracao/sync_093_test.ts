// Etapa 093 do QA: a acao `sync` nao pode mais responder queued:true para uma
// sincronizacao que nao existe. O teste le o codigo-fonte porque a rota exige
// JWT/CSRF/banco; o contrato verificado e o do retorno.
import { assert, assertEquals, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));

Deno.test('sync responde 501 NOT_IMPLEMENTED', () => {
  assertStringIncludes(src, "'Sincronizacao automatica de integracoes nao implementada'");
  assertStringIncludes(src, '501');
  assertStringIncludes(src, "'NOT_IMPLEMENTED'");
});

Deno.test('sync deixa de anunciar queued', () => {
  assert(!src.includes('queued: true'), 'a rota voltou a anunciar sincronizacao enfileirada');
});

Deno.test('sync registra o rastro como nao_implementado', () => {
  assertStringIncludes(src, "status: 'nao_implementado'");
  assert(!src.includes("status: 'received'"));
});

Deno.test('acao status e auditoria continuam existindo', () => {
  assertEquals(src.includes("body.action === 'status'"), true);
  assertEquals(src.includes("evento: 'SYNC_INTEGRATION'"), true);
});
