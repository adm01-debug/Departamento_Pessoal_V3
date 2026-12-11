// Prova que o disparo de saída do DP assina no envelope v2 do kit e que o
// formato mudou de verdade (E026): o verificador do kit aprova o cabeçalho
// enviado, e um receptor que valide só o corpo recusa com a flag desligada.
import { assertEquals, assertNotEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import {
  CABECALHO_ASSINATURA,
  CABECALHO_TIMESTAMP,
  conferirAssinatura,
} from '../_shared/promo-tarefas/assinatura.ts';
import {
  CABECALHO_ASSINATURA_V2_COMPAT,
  assinarSoCorpo,
  cabecalhosDeEntrega,
  compatV1Ligado,
} from './assinatura-envio.ts';

const SEGREDO = 'segredo-de-teste-do-disparo';
const AGORA = 1_765_000_000_000; // ms fixos: o carimbo entra na assinatura
const CORPO = JSON.stringify({
  event_id: '11111111-1111-4111-8111-111111111111',
  event: 'colaborador.desligado',
  data: { colaborador_id: 'abc' },
  timestamp: '2026-12-11T07:00:00.000Z',
});

function base(extra: Record<string, unknown> = {}) {
  return {
    evento: 'colaborador.desligado',
    eventId: '11111111-1111-4111-8111-111111111111',
    corpo: CORPO,
    segredo: SEGREDO,
    agoraMs: AGORA,
    ...extra,
  } as Parameters<typeof cabecalhosDeEntrega>[0];
}

/** Receptor que ainda valida só o corpo (comportamento anterior ao E026). */
async function receptorSoCorpo(h: Record<string, string>): Promise<number> {
  const recebida = h[CABECALHO_ASSINATURA] ?? '';
  return recebida === (await assinarSoCorpo(SEGREDO, CORPO)) ? 200 : 401;
}

Deno.test('v2: manda x-timestamp e assina ts.corpo', async () => {
  const h = await cabecalhosDeEntrega(base());
  assertEquals(h[CABECALHO_TIMESTAMP], String(Math.floor(AGORA / 1000)));
  assertEquals(h[CABECALHO_ASSINATURA]?.startsWith('sha256='), true);
  assertEquals(h[CABECALHO_ASSINATURA_V2_COMPAT], undefined);
});

Deno.test('v2: o verificador do kit aprova o cabeçalho enviado', async () => {
  const h = await cabecalhosDeEntrega(base());
  const r = await conferirAssinatura({
    segredos: [SEGREDO],
    assinatura: h[CABECALHO_ASSINATURA],
    timestamp: h[CABECALHO_TIMESTAMP],
    corpo: CORPO,
    agoraMs: AGORA,
  });
  assertEquals(r, { ok: true });
});

Deno.test('v2: a assinatura não é mais a do corpo puro', async () => {
  const h = await cabecalhosDeEntrega(base());
  assertNotEquals(h[CABECALHO_ASSINATURA], await assinarSoCorpo(SEGREDO, CORPO));
});

Deno.test('ENVELOPE_V1_COMPAT=false: receptor que valida só o corpo recusa (401)', async () => {
  const h = await cabecalhosDeEntrega(base({ compatV1: false }));
  assertEquals(await receptorSoCorpo(h), 401);
});

Deno.test('ENVELOPE_V1_COMPAT=true: assinante antigo segue passando e o v2 viaja em paralelo', async () => {
  const h = await cabecalhosDeEntrega(base({ compatV1: true }));
  assertEquals(await receptorSoCorpo(h), 200);
  const r = await conferirAssinatura({
    segredos: [SEGREDO],
    assinatura: h[CABECALHO_ASSINATURA_V2_COMPAT],
    timestamp: h[CABECALHO_TIMESTAMP],
    corpo: CORPO,
    agoraMs: AGORA,
  });
  assertEquals(r, { ok: true });
});

Deno.test('janela de 5 min: carimbo de 6 min atrás é recusado pelo kit', async () => {
  const h = await cabecalhosDeEntrega(base());
  const r = await conferirAssinatura({
    segredos: [SEGREDO],
    assinatura: h[CABECALHO_ASSINATURA],
    timestamp: h[CABECALHO_TIMESTAMP],
    corpo: CORPO,
    agoraMs: AGORA + 6 * 60 * 1000,
  });
  assertEquals(r, { ok: false, motivo: 'fora_da_janela' });
});

Deno.test('corpo adulterado em trânsito é recusado', async () => {
  const h = await cabecalhosDeEntrega(base());
  const r = await conferirAssinatura({
    segredos: [SEGREDO],
    assinatura: h[CABECALHO_ASSINATURA],
    timestamp: h[CABECALHO_TIMESTAMP],
    corpo: CORPO.replace('abc', 'xyz'),
    agoraMs: AGORA,
  });
  assertEquals(r, { ok: false, motivo: 'assinatura_invalida' });
});

Deno.test('rotação de segredo: o segredo "próximo" também aprova', async () => {
  const h = await cabecalhosDeEntrega(base());
  const r = await conferirAssinatura({
    segredos: ['outro-segredo', SEGREDO],
    assinatura: h[CABECALHO_ASSINATURA],
    timestamp: h[CABECALHO_TIMESTAMP],
    corpo: CORPO,
    agoraMs: AGORA,
  });
  assertEquals(r, { ok: true });
});

Deno.test('webhook sem secret: não assina, mas ainda carimba', async () => {
  const h = await cabecalhosDeEntrega(base({ segredo: null }));
  assertEquals(h[CABECALHO_ASSINATURA], undefined);
  assertEquals(h[CABECALHO_ASSINATURA_V2_COMPAT], undefined);
  assertEquals(h[CABECALHO_TIMESTAMP], String(Math.floor(AGORA / 1000)));
});

Deno.test('flag: só a string "true" liga o compat', () => {
  assertEquals(compatV1Ligado('true'), true);
  assertEquals(compatV1Ligado(' TRUE '), true);
  assertEquals(compatV1Ligado('false'), false);
  assertEquals(compatV1Ligado('1'), false);
  assertEquals(compatV1Ligado(undefined), false);
  assertEquals(compatV1Ligado(null), false);
});
