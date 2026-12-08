// Etapa 242: garante que o hash da parte sai do que foi efetivamente gravado e
// que o teto de bytes encerra a execucao em vez de estourar a memoria.
import { assert, assertEquals, assertFalse, assertStringIncludes } from 'https://deno.land/std@0.224.0/testing/asserts.ts';
import { sha256Hex } from '../_shared/integrityHash.ts';
import { BACKUP_MAX_BYTES, buildPart, deveParar, parteJson } from './backupParts.ts';

Deno.test('parte gravada traz empresa, tabela, contagem e dados', () => {
  const rows = [{ id: 'a' }, { id: 'b' }];
  const body = parteJson('empresa-1', 'colaboradores', rows);
  const parsed = JSON.parse(body);
  assertEquals(parsed.empresa_id, 'empresa-1');
  assertEquals(parsed.table, 'colaboradores');
  assertEquals(parsed.registros, 2);
  assertEquals(parsed.data, rows);
});

Deno.test('buildPart devolve o sha256 do corpo gravado, nao de outro payload', async () => {
  const { body, part } = await buildPart('empresa-1', 'holerites', [{ id: 'x' }], 'backup-1/holerites.json');
  assertEquals(part.sha256, await sha256Hex(body));
  assertEquals(part.bytes, new TextEncoder().encode(body).byteLength);
  assertEquals(part.registros, 1);
  assertEquals(part.file, 'backup-1/holerites.json');
  assertStringIncludes(body, '"holerites"');
});

Deno.test('deveParar so encerra ao atingir o teto', () => {
  assertFalse(deveParar(BACKUP_MAX_BYTES - 1));
  assert(deveParar(BACKUP_MAX_BYTES));
  assert(deveParar(0, 0));
});
