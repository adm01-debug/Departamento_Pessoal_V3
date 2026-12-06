// Item folha-paga-0307 — arredondamento half-up de valores em centavos.
// Roda com: deno test bigint-arredondamento.test.ts
import { assert, assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { aplicarBps, dividirHalfUp } from "./bigint-arredondamento.ts";

Deno.test("sobe no meio (1,5 centavo vira 2)", () => {
  assertEquals(dividirHalfUp(3n, 2n), 2n);
});

Deno.test("arredonda para baixo abaixo do meio", () => {
  assertEquals(dividirHalfUp(4n, 3n), 1n); // 1,333
});

Deno.test("divisão exata não muda", () => {
  assertEquals(dividirHalfUp(10n, 5n), 2n);
});

Deno.test("provisão de férias 4/36 sobe quando a fração passa do meio", () => {
  // salário R$ 3.000,01 = 300001 centavos; 300001*4/36 = 33333,44 → 33333
  assertEquals(dividirHalfUp(300001n * 4n, 36n), 33333n);
  // salário R$ 3.000,05: 300005*4/36 = 33333,88 → 33334 (truncamento daria 33333)
  assertEquals(dividirHalfUp(300005n * 4n, 36n), 33334n);
});

Deno.test("provisão de 13º salário/12 sobe no meio", () => {
  // 400002/12 = 33333,5 → 33334 (truncamento daria 33333)
  assertEquals(dividirHalfUp(400002n, 12n), 33334n);
});

Deno.test("13º proporcional por avos sobe no meio", () => {
  // 100003 * 7 / 12 = 58335,08 → 58335
  assertEquals(dividirHalfUp(100003n * 7n, 12n), 58335n);
  // 10000 * 3 / 12 = 2500 exato
  assertEquals(dividirHalfUp(10000n * 3n, 12n), 2500n);
});

Deno.test("percentual em bps arredonda half-up", () => {
  // 2.000 bps (20%) sobre 123457 = 24691,4 → 24691
  assertEquals(aplicarBps(123457n, 2000n), 24691n);
  // 2.000 bps sobre 123475 = 24695 exato
  assertEquals(aplicarBps(123475n, 2000n), 24695n);
});

Deno.test("negativo espelha o positivo", () => {
  assertEquals(dividirHalfUp(-3n, 2n), -2n);
  assertEquals(dividirHalfUp(-4n, 3n), -1n);
});

Deno.test("denominador zero é erro de programação", () => {
  assertThrows(() => dividirHalfUp(1n, 0n));
});

Deno.test("truncamento antigo perdia centavo neste caso real", () => {
  const salario = 300005n;      // R$ 3.000,05
  const antigo = (salario * 4n) / 36n;
  const novo = dividirHalfUp(salario * 4n, 36n);
  assert(novo === antigo + 1n, `esperado ${antigo + 1n}, obtido ${novo}`);
});
