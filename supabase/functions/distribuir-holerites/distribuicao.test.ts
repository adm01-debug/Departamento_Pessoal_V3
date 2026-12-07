import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { avaliarDistribuicao, jaDistribuida, podeRetentar } from './distribuicao.ts';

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

// --- Etapa 240 (TR-21): retentativa de falha com teto ---

Deno.test('retentativa: falhou abaixo do teto volta para a fila', () => {
  for (const tentativas of [1, 2, 3, 4]) {
    assertEquals(podeRetentar({ status: 'falhou', tentativas }), true);
  }
});

Deno.test('retentativa: falhou no teto não volta mais', () => {
  assertEquals(podeRetentar({ status: 'falhou', tentativas: 5 }), false);
  assertEquals(podeRetentar({ status: 'falhou', tentativas: 99 }), false);
});

Deno.test('retentativa: tentativas nulo conta como primeira tentativa', () => {
  assertEquals(podeRetentar({ status: 'falhou' }), true);
  assertEquals(podeRetentar({ status: 'falhou', tentativas: null }), true);
});

Deno.test('retentativa: enviado nunca volta, mesmo com tentativas baixo', () => {
  assertEquals(podeRetentar({ status: 'enviado', tentativas: 1 }), false);
});

Deno.test('retentativa: enfileirado não é caso de podeRetentar (vai na fila por outro caminho)', () => {
  assertEquals(podeRetentar({ status: 'enfileirado', tentativas: 1 }), false);
});

Deno.test('jaDistribuida: os três status conhecidos bloqueiam distribuição nova', () => {
  assertEquals(jaDistribuida({ status: 'enviado' }), true);
  assertEquals(jaDistribuida({ status: 'enfileirado' }), true);
  assertEquals(jaDistribuida({ status: 'falhou' }), true);
  assertEquals(jaDistribuida({ status: 'cancelado' }), false);
});