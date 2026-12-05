// Etapa 099 do QA: a rota antiga de backup nao pode mais anunciar sucesso.
import { assert, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));

Deno.test('responde 410 GONE apontando para backup-automatico', () => {
  assertStringIncludes(src, "'Funcao descontinuada: use backup-automatico'");
  assertStringIncludes(src, '410');
  assertStringIncludes(src, "'GONE'");
});

Deno.test('nao escreve mais auditoria de backup criado', () => {
  assert(!src.includes('BACKUP_CREATED'));
  assert(!src.includes('audit_log'));
});

Deno.test('nao anuncia mais backup concluido', () => {
  assert(!src.includes('conclu'));
  assert(!src.includes('success: true'));
});
