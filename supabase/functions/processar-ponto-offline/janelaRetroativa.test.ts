// Janela de retroatividade da batida offline (etapa 313).
// Testa o módulo puro `janelaRetroativa.ts`. Importar `index.ts` subiria o
// `serve()` do Deno e o runner da CI recusa abrir o listener.
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  atrasoEmHoras,
  JANELA_RETROATIVA_HORAS,
  LIMITE_ABSOLUTO_DIAS,
  partirTimestamp,
  precisaConferencia,
  TOLERANCIA_FUTURO_MIN,
} from "./janelaRetroativa.ts";

Deno.test("partirTimestamp aceita ISO e formato com espaço", () => {
  assertEquals(partirTimestamp("2026-11-20T08:00:00.000Z"), {
    data: "2026-11-20",
    hora: "08:00",
  });
  assertEquals(partirTimestamp("2026-11-20 08:15:59"), {
    data: "2026-11-20",
    hora: "08:15",
  });
});

Deno.test("partirTimestamp devolve null em formato torto (ER-18)", () => {
  assertEquals(partirTimestamp("20/11/2026"), null);
  assertEquals(partirTimestamp(""), null);
});

Deno.test("atrasoEmHoras mede contra o relógio informado", () => {
  const agora = Date.parse("2026-12-03T12:00:00.000Z");
  assertEquals(atrasoEmHoras("2026-12-03T11:00:00.000Z", agora), 1);
  assert(atrasoEmHoras("2026-12-03T13:00:00.000Z", agora) < 0);
});

Deno.test("limites da janela batem com a decisão de negócio", () => {
  assertEquals(TOLERANCIA_FUTURO_MIN, 5);
  assertEquals(JANELA_RETROATIVA_HORAS, 72);
  assertEquals(LIMITE_ABSOLUTO_DIAS, 30);
  // O limite absoluto é a faixa externa: tem mais dias que a janela de conferência.
  assert(LIMITE_ABSOLUTO_DIAS * 24 > JANELA_RETROATIVA_HORAS);
});

Deno.test("precisaConferencia marca só o atraso acima da janela retroativa", () => {
  assertEquals(precisaConferencia(JANELA_RETROATIVA_HORAS), false);
  assertEquals(precisaConferencia(JANELA_RETROATIVA_HORAS + 1), true);
  assertEquals(precisaConferencia(-1), false);
});
