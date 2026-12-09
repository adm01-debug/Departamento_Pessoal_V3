// Etapa 259 do QA: a rota nao pode devolver o texto do erro interno ao cliente.
// O detalhe saneado continua indo para o Sentry, mas nao para o corpo da resposta.
import { assert, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));

Deno.test('erro interno responde com frase generica', () => {
  assertStringIncludes(src, "'Erro interno na sincronizacao com o Bitrix24'");
});

Deno.test('erro interno nao devolve a mensagem crua ao cliente', () => {
  assert(!src.includes('error: message }'), 'a rota voltou a devolver o texto do erro interno');
});

Deno.test('o detalhe saneado continua indo para o Sentry', () => {
  assertStringIncludes(src, "captureException(new Error(sanitized), { fn: 'sincronizar-bitrix' })");
});

Deno.test('o corpo de erro mantem o formato success/error que o chamador le', () => {
  assertStringIncludes(src, 'success: false, error:');
});
