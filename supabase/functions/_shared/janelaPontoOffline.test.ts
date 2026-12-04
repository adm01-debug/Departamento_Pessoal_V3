import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import {
  classificarTimestampOffline,
  arredondarAtrasoHoras,
  TOLERANCIA_FUTURO_MIN,
  JANELA_RETROATIVA_HORAS,
  LIMITE_ABSOLUTO_DIAS,
} from './janelaPontoOffline.ts';

const AGORA = Date.parse('2026-12-03T18:00:00.000Z');
const emMinutos = (min: number) => new Date(AGORA + min * 60_000).toISOString();

Deno.test('batida recente dentro da janela: grava sem anomalia', () => {
  const r = classificarTimestampOffline(emMinutos(-10), AGORA);
  assertEquals(r.tipo, 'ok');
  if (r.tipo !== 'ok') return;
  assertEquals(r.marcarAnomalia, false);
  assertEquals(r.janelaAplicada, `dentro_${JANELA_RETROATIVA_HORAS}h`);
  assertEquals(Math.round(r.atrasoHoras), 0);
});

Deno.test('exatamente no limite de retroatividade ainda não marca anomalia', () => {
  const r = classificarTimestampOffline(emMinutos(-JANELA_RETROATIVA_HORAS * 60), AGORA);
  assertEquals(r.tipo, 'ok');
  if (r.tipo === 'ok') assertEquals(r.marcarAnomalia, false);
});

Deno.test('100h de atraso (acima das 72h): grava e marca para conferência do RH', () => {
  const r = classificarTimestampOffline(emMinutos(-100 * 60), AGORA);
  assertEquals(r.tipo, 'ok');
  if (r.tipo !== 'ok') return;
  assertEquals(r.marcarAnomalia, true);
  assertEquals(r.janelaAplicada, `intermediaria_${JANELA_RETROATIVA_HORAS}h`);
  assertEquals(Math.round(r.atrasoHoras), 100);
  if (!r.marcarAnomalia) throw new Error('deveria marcar anomalia');
  assertEquals(r.justificativaAnomalia.includes('100h'), true);
});

Deno.test('acima de 30 dias: recusa definitiva (fora da janela)', () => {
  const r = classificarTimestampOffline(emMinutos(-(LIMITE_ABSOLUTO_DIAS * 24 + 1) * 60), AGORA);
  assertEquals(r.tipo, 'fora_da_janela');
});

Deno.test('relógio adiantado além da tolerância: recusa como futuro', () => {
  const r = classificarTimestampOffline(emMinutos(TOLERANCIA_FUTURO_MIN + 1), AGORA);
  assertEquals(r.tipo, 'futuro');
});

Deno.test('dentro da tolerância de futuro continua aceito', () => {
  const r = classificarTimestampOffline(emMinutos(TOLERANCIA_FUTURO_MIN - 1), AGORA);
  assertEquals(r.tipo, 'ok');
});

Deno.test('timestamp não interpretável não é aceito como batida normal', () => {
  assertEquals(classificarTimestampOffline('ontem', AGORA).tipo, 'futuro');
  assertEquals(classificarTimestampOffline(undefined, AGORA).tipo, 'futuro');
});

Deno.test('arredonda o atraso para 2 casas em device_metadata', () => {
  assertEquals(arredondarAtrasoHoras(3.14159), 3.14);
  assertEquals(arredondarAtrasoHoras(0), 0);
});
