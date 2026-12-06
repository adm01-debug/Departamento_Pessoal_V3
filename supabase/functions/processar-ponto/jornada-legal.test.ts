import { assertEquals } from 'jsr:@std/assert@^1';
import {
  deficitInterjornada,
  deficitIntrajornada,
  intervaloIntrajornada,
  INTERJORNADA_MIN,
} from './logica.ts';

Deno.test('art. 71: acima de 6h exige 1h de intervalo', () => {
  assertEquals(deficitIntrajornada(8 * 60, 30), 30);
  assertEquals(deficitIntrajornada(8 * 60, 60), 0);
  assertEquals(deficitIntrajornada(8 * 60, 90), 0);
});

Deno.test('art. 71: entre 4h e 6h exige 15 min', () => {
  assertEquals(deficitIntrajornada(5 * 60, 0), 15);
  assertEquals(deficitIntrajornada(5 * 60, 15), 0);
});

Deno.test('art. 71: até 4h nao ha intervalo obrigatorio', () => {
  assertEquals(deficitIntrajornada(3 * 60, 0), 0);
});

Deno.test('intervalo praticado soma os vaos entre turnos do dia', () => {
  const slots = [
    {
      entrada: { data: '2026-01-05', hora: '08:00' },
      saida: { data: '2026-01-05', hora: '12:00' },
    },
    {
      entrada: { data: '2026-01-05', hora: '13:00' },
      saida: { data: '2026-01-05', hora: '17:00' },
    },
  ];
  assertEquals(intervaloIntrajornada(slots), 60);
  assertEquals(deficitIntrajornada(8 * 60, intervaloIntrajornada(slots)), 0);
});

Deno.test('intervalo praticado ignora turno ainda aberto', () => {
  const slots = [{ entrada: { data: '2026-01-05', hora: '08:00' }, saida: null }];
  assertEquals(intervaloIntrajornada(slots), 0);
});

Deno.test('art. 66: interjornada de 11h', () => {
  // Saiu 23:00 (1380) e entrou 07:00 (420) do dia seguinte -> 8h20 de descanso.
  const descanso = 420 + 24 * 60 - 1380;
  assertEquals(descanso, 480);
  // fim anterior = 23:00 de ontem (-60); inicio 07:00 (420) -> 8h de descanso,
  // faltam 3h para as 11h.
  assertEquals(deficitInterjornada(-60, 420), 180);
  assertEquals(INTERJORNADA_MIN, 660);
});

Deno.test('art. 66: sem jornada anterior nao ha deficit', () => {
  assertEquals(deficitInterjornada(null, 480), 0);
});

Deno.test('art. 66: deficit quando descansa menos de 11h', () => {
  // Saida 22:00 (1320) e entrada no dia seguinte 06:00 (360) -> 8h.
  // fim anterior = 22:00 de ontem = -120 min em relacao a meia-noite de hoje
  assertEquals(deficitInterjornada(-120, 360), 180);
  // Saida 23:30 (1410) e entrada 10:00 (600) -> 10h30 -> faltam 30min.
  // fim anterior = 23:30 de ontem = -30 min
  assertEquals(deficitInterjornada(-30, 600), 30);
});
