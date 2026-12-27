import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { carregar, chamar, EMPRESA, OUTRA_EMPRESA } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const consulta = (table: string, empresaId = EMPRESA) => ({ action: "query_cached", table, empresaId });

for (const tabela of ["colaboradores", "folhas_pagamento", "ferias", "beneficios"]) {
  Deno.test(`cache ${tabela}: consulta só para RH e administrador`, async () => {
    for (const papel of ["comum", "gestor"] as const) {
      const r = await chamar(handler, { papel, corpo: consulta(tabela) });
      assertEquals([papel, r.status, r.tabelas], [papel, 403, []]);
    }
    for (const papel of ["rh", "admin"] as const) {
      const r = await chamar(handler, { papel, corpo: consulta(tabela), linhas: () => [{ id: 1 }] });
      assertEquals([papel, r.status, r.tabelas], [papel, 200, [`GET ${tabela}`]]);
    }
  });
}

Deno.test("cache: RH de uma empresa não consulta outra", async () => {
  const r = await chamar(handler, { papel: "rh", corpo: consulta("colaboradores", OUTRA_EMPRESA) });
  assertEquals([r.status, r.tabelas], [403, []]);
});

Deno.test("cache: guardar e ler o próprio valor continua para todos", async () => {
  await chamar(handler, { papel: "comum", corpo: { action: "set", key: "k", value: 7 } });
  assertEquals((await chamar(handler, { papel: "comum", corpo: { action: "get", key: "k" } })).json.data, 7);
  assertEquals((await chamar(handler, { papel: "rh", corpo: { action: "get", key: "k" } })).json.hit, false);
});
