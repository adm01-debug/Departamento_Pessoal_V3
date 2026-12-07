// Etapa 259 do QA: a rota nao pode devolver o texto do erro interno ao cliente.
// O teste le o codigo-fonte porque a rota exige JWT/CSRF/banco; o contrato
// verificado e o do retorno do `catch`.
import { assert, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));

Deno.test('erro interno responde com frase generica, sem detalhe do banco', () => {
  assertStringIncludes(src, "'Erro interno ao processar a integração.'");
  assertStringIncludes(src, "'INTERNAL_ERROR'");
});

Deno.test('erro interno nao devolve error.message ao cliente', () => {
  assert(!src.includes('error: message }'), 'a rota voltou a devolver o texto do erro interno');
  assert(!src.includes('error: error.message'), 'a rota voltou a devolver o texto do erro interno');
});

Deno.test('o erro original continua indo para o Sentry', () => {
  assertStringIncludes(src, "captureException(error, { fn: 'integracao' })");
});
