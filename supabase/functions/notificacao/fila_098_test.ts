// Etapa 098 do QA: o enfileiramento nao pode voltar a criar linhas de push sem
// sender VAPID, que o dreno marcava como falha fixa e escondia erro real de email.
import { assert, assertStringIncludes } from 'https://deno.land/std@0.168.0/testing/asserts.ts';

const src = await Deno.readTextFile(new URL('./index.ts', import.meta.url));
const dreno = await Deno.readTextFile(new URL('../processar-agendamentos/filaNotificacoes.ts', import.meta.url));

Deno.test('so enfileira email', () => {
  assertStringIncludes(src, "tipo: 'email'");
  assert(!src.includes("tipo: 'push'"), 'voltou a enfileirar push sem VAPID');
});

Deno.test('guarda do dreno contra push antigo continua de pe', () => {
  assertStringIncludes(dreno, 'push_sem_vapid');
  assertStringIncludes(dreno, 'item.tipo === "push"');
});

Deno.test('cabeçalho registra o que falta para push', () => {
  assertStringIncludes(src, 'VAPID');
});
