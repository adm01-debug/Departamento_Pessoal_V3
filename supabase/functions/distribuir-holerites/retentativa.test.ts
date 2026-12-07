import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import {
  MAX_TENTATIVAS,
  deveRetentar,
  erroComTentativa,
  motivoOriginal,
  tentativasFeitas,
} from './retentativa.ts';

Deno.test('tentativasFeitas lê o prefixo retry:<n>', () => {
  assertEquals(tentativasFeitas('retry:3:rate_limit'), 3);
  assertEquals(tentativasFeitas('retry:1'), 1);
});

Deno.test('tentativasFeitas devolve 0 para erro legado sem prefixo', () => {
  assertEquals(tentativasFeitas('sem_email'), 0);
  assertEquals(tentativasFeitas(null), 0);
  assertEquals(tentativasFeitas(undefined), 0);
  assertEquals(tentativasFeitas('retry:abc'), 0);
});

Deno.test('motivoOriginal remove só o prefixo de contagem', () => {
  assertEquals(motivoOriginal('retry:2:sem_telefone'), 'sem_telefone');
  assertEquals(motivoOriginal('sem_email'), 'sem_email');
  assertEquals(motivoOriginal(null), null);
});

Deno.test('erroComTentativa incrementa preservando o motivo', () => {
  assertEquals(erroComTentativa('sem_email'), 'retry:1:sem_email');
  assertEquals(erroComTentativa('retry:1:sem_email'), 'retry:2:sem_email');
  assertEquals(erroComTentativa('retry:2:sem_email'), 'retry:3:sem_email');
});

Deno.test('deveRetentar só olha linhas falhou de canal com envio', () => {
  assert(deveRetentar({ status: 'falhou', canal: 'email' }));
  assert(deveRetentar({ status: 'falhou', canal: 'whatsapp' }));
  assert(!deveRetentar({ status: 'falhou', canal: 'portal' }));
  assert(!deveRetentar({ status: 'enviado', canal: 'email' }));
  assert(!deveRetentar({ status: 'enfileirado', canal: 'email' }));
});

Deno.test('deveRetentar respeita o teto de tentativas', () => {
  const noLimite = `retry:${MAX_TENTATIVAS}:rate_limit`;
  const antes = `retry:${MAX_TENTATIVAS - 1}:rate_limit`;
  assert(deveRetentar({ status: 'falhou', canal: 'email', erro: antes }));
  assert(!deveRetentar({ status: 'falhou', canal: 'email', erro: noLimite }));
  assert(!deveRetentar({ status: 'falhou', canal: 'email', erro: `retry:${MAX_TENTATIVAS + 3}:x` }));
});

Deno.test('ciclo completo: cinco falhas levam a linha ao estado final', () => {
  // Primeira falha: linha sem histórico. A contagem só começa quando a linha
  // já tem `erro` (o primeiro envio não é retentativa).
  let erro: string | null = 'rate_limit';
  let tentativas = 0;
  while (deveRetentar({ status: 'falhou', canal: 'email', erro })) {
    erro = erroComTentativa(erro);
    tentativas++;
    assert(tentativas <= MAX_TENTATIVAS + 1, 'laço infinito de retentativa');
  }
  assertEquals(tentativas, MAX_TENTATIVAS);
  assertEquals(tentativasFeitas(erro), MAX_TENTATIVAS);
  assertEquals(motivoOriginal(erro), 'rate_limit');
});