import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { avaliarDistribuicao } from './distribuicao.ts';

Deno.test('distribuicao: folha fechada ou paga libera', () => {
  assertEquals(avaliarDistribuicao('fechada'), { permitido: true });
  assertEquals(avaliarDistribuicao('paga'), { permitido: true });
});

Deno.test('distribuicao: folha aberta ou em cálculo recusa com orientação', () => {
  for (const status of ['aberta', 'calculada']) {
    const r = avaliarDistribuicao(status);
    assertEquals(r.permitido, false);
    assertEquals(r.permitido === false && r.motivo.includes('feche a folha'), true);
  }
});

Deno.test('distribuicao: status nulo/desconhecido não passa por omissão', () => {
  for (const status of [null, undefined, '']) {
    const r = avaliarDistribuicao(status);
    assertEquals(r.permitido, false);
    assertEquals(r.permitido === false && r.motivo.includes('desconhecido'), true);
  }
});

Deno.test('distribuicao: status inesperado aparece na mensagem, não vira genérico', () => {
  const r = avaliarDistribuicao('cancelada');
  assertEquals(r.permitido, false);
  assertEquals(r.permitido === false && r.motivo.includes('cancelada'), true);
});
