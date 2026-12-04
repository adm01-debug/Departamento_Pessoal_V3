import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { LEASE_MINUTOS, limiteLease, podeReivindicar } from './claim.ts';

const AGORA = new Date('2026-12-03T12:00:00.000Z');
const minutosAtras = (m: number) => new Date(AGORA.getTime() - m * 60_000).toISOString();

Deno.test('lease de 15 minutos', () => {
  assertEquals(LEASE_MINUTOS, 15);
  assertEquals(limiteLease(AGORA), '2026-12-03T11:45:00.000Z');
});

Deno.test('linha enviada ou que falhou nunca e reivindicada', () => {
  assertEquals(podeReivindicar({ id: '1', status: 'enviado', updated_at: minutosAtras(60) }, AGORA), false);
  assertEquals(podeReivindicar({ id: '2', status: 'falhou', updated_at: minutosAtras(60) }, AGORA), false);
});

Deno.test('enfileirado recente pertence a outra invocacao', () => {
  assertEquals(podeReivindicar({ id: '3', status: 'enfileirado', updated_at: minutosAtras(1) }, AGORA), false);
  assertEquals(podeReivindicar({ id: '4', status: 'enfileirado', updated_at: minutosAtras(14) }, AGORA), false);
});

Deno.test('enfileirado orfao e resgatado depois do lease', () => {
  assertEquals(podeReivindicar({ id: '5', status: 'enfileirado', updated_at: minutosAtras(16) }, AGORA), true);
  assertEquals(podeReivindicar({ id: '6', status: 'enfileirado', updated_at: minutosAtras(600) }, AGORA), true);
});

Deno.test('exatamente no limite ainda nao expirou', () => {
  assertEquals(podeReivindicar({ id: '7', status: 'enfileirado', updated_at: limiteLease(AGORA) }, AGORA), false);
});

Deno.test('sem data ou data corrompida nao bloqueia o envio para sempre', () => {
  assertEquals(podeReivindicar({ id: '8', status: 'enfileirado', updated_at: null }, AGORA), true);
  assertEquals(podeReivindicar({ id: '9', status: 'enfileirado', updated_at: 'ontem' }, AGORA), true);
});
