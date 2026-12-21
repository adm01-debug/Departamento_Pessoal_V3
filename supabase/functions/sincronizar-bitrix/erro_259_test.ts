// RB-206: a rota `sincronizar-bitrix` foi descontinuada (Bitrix24 substituido
// pelo cadastro proprio do DP). O teste antigo de sanonizacao do erro interno
// nao se aplica mais; o que precisa ficar garantido agora e que ela responda
// 410 com um ponteiro para o substituto e sem expor nada interno.
import { assert, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));

Deno.test('rota descontinuada responde 410 INTEGRACAO_DESCONTINUADA', () => {
  assertStringIncludes(src, 'DESCONTINUADO_STATUS = 410');
  assertStringIncludes(src, "'INTEGRACAO_DESCONTINUADA'");
});

Deno.test('mensagem aponta para o substituto (cadastro proprio/importacao)', () => {
  assertStringIncludes(src, 'Importacao em Massa');
});

Deno.test('rota desligada nao chama mais o Bitrix24', () => {
  assert(!src.includes('safeFetch'), 'a rota voltou a chamar a API do Bitrix24');
  assert(!src.includes('bitrix24_config'), 'a rota voltou a ler a configuracao do Bitrix24');
  assert(!src.includes('bitrix24_sync_logs'), 'a rota voltou a gravar logs de sincronizacao');
});

Deno.test('implementacao original preservada como legado', async () => {
  const legado = await Deno.readTextFile(new URL('./_legado/implementacao-2025.ts.txt', import.meta.url));
  assertStringIncludes(legado, 'sync_departamentos');
  assertStringIncludes(legado, 'bitrix24_sync_logs');
});
