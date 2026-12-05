import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';
import { chaveSinteticaImportacao, mensagemImportacao, resumoImportacao } from './resultado.ts';

Deno.test('sem erro o status é completo e success é true', () => {
  const r = resumoImportacao(50, 50, 0);
  assertEquals(r.status, 'completo');
  assertEquals(r.success, true);
});

Deno.test('lote parcial NÃO é sucesso (defeito do ER-05)', () => {
  const r = resumoImportacao(50, 47, 3, [{ lote: 1, primeiraLinha: 1, linhas: 3, motivo: 'duplicate key' }]);
  assertEquals(r.status, 'parcial');
  assertEquals(r.success, false);
  assertEquals(r.inserted, 47);
});

Deno.test('lista de lotes falhos é limitada a 20 e o número negativo é saneado', () => {
  const detalhes = Array.from({ length: 30 }, (_, i) => ({ lote: i + 1, primeiraLinha: i * 50, linhas: 50, motivo: 'x' }));
  const r = resumoImportacao(1500, 0, -5, detalhes);
  assertEquals(r.detalhes.length, 20);
  assertEquals(r.errors, 0);
});

Deno.test('mensagem diz quantos entraram de quantos', () => {
  const parcial = mensagemImportacao(resumoImportacao(50, 47, 3, [{ lote: 1, primeiraLinha: 1, linhas: 3, motivo: 'x' }]));
  assertStringIncludes(parcial, '47 de 50');
  assertStringIncludes(parcial, '1 lote falhou');
  assertEquals(mensagemImportacao(resumoImportacao(0, 0, 0)), 'Nada para importar.');
  assertEquals(mensagemImportacao(resumoImportacao(2, 2, 0)), '2 de 2 registros importados.');
});

Deno.test('chave sintética é estável para o mesmo conteúdo e válida para o módulo', async () => {
  const a = await chaveSinteticaImportacao('cargos', 'e-1', 'nome\nAnalista');
  const b = await chaveSinteticaImportacao('cargos', 'e-1', 'nome\nAnalista');
  const c = await chaveSinteticaImportacao('cargos', 'e-1', 'nome\nGerente');
  const d = await chaveSinteticaImportacao('cargos', 'e-2', 'nome\nAnalista');
  assertEquals(a, b);
  assert(a !== c, 'conteúdo diferente precisa gerar chave diferente');
  assert(a !== d, 'empresa diferente precisa gerar chave diferente');
  assert(/^[A-Za-z0-9._~:-]{16,128}$/.test(a), a);
});
