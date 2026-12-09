import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { schemaBatidaOffline } from './schemaBatida.ts';

const base = {
  id: 'fila-1',
  empresa_id: '11111111-2222-3333-4444-555555555555',
  colaborador_id: '66666666-7777-8888-9999-000000000000',
  timestamp: '2026-11-20T08:13:59.123Z',
  tipo: 'entrada',
  dispositivoId: 'aparelho-1',
} as const;

Deno.test('aceita o payload que o app enfileira', () => {
  const r = schemaBatidaOffline.safeParse({
    ...base,
    latitude: -23.55,
    longitude: -46.63,
    precisao: 12,
    foto_base64: null,
    has_photo_in_idb: true,
    criado_em: '2026-11-20T08:14:02.000Z',
    tentativas: 2,
  });
  assertEquals(r.success, true);
});

Deno.test('aceita timestamp sem "T", que já sincronizava antes', () => {
  assertEquals(schemaBatidaOffline.safeParse({ ...base, timestamp: '2026-11-20 08:00' }).success, true);
});

Deno.test('recusa timestamp que não é data/hora — antes virava TypeError', () => {
  const r = schemaBatidaOffline.safeParse({ ...base, timestamp: 'ontem de manhã' });
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.error.issues[0].path, ['timestamp']);
});

Deno.test('recusa tipo fora do enum', () => {
  const r = schemaBatidaOffline.safeParse({ ...base, tipo: 'intervalo' });
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.error.issues[0].path, ['tipo']);
});

Deno.test('recusa UUID malformado em empresa_id', () => {
  const r = schemaBatidaOffline.safeParse({ ...base, empresa_id: 'emp-1' });
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.error.issues[0].path, ['empresa_id']);
});

Deno.test('recusa campo desconhecido (cliente desatualizado ou adulteração)', () => {
  const r = schemaBatidaOffline.safeParse({ ...base, empresaId: base.empresa_id });
  assertEquals(r.success, false);
  if (!r.success) assertEquals(r.error.issues[0].code, 'unrecognized_keys');
});
