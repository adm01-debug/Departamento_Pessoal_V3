import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { carregar, chamar, EMPRESA } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const sync = { action: "sync", empresaId: EMPRESA, provider: "esocial" };
const status = { action: "status", empresaId: EMPRESA };

Deno.test("integracao: comum e gestor não consultam nem registram", async () => {
  for (const papel of ["comum", "gestor"] as const) {
    for (const corpo of [sync, status]) {
      const r = await chamar(handler, { papel, corpo });
      assertEquals([papel, corpo.action, r.status, r.tabelas], [papel, corpo.action, 403, []]);
    }
  }
});

Deno.test("integracao: RH registra o pedido; a lista do sistema inteiro é do administrador", async () => {
  assertEquals((await chamar(handler, { papel: "rh", corpo: sync })).status, 501);
  assertEquals((await chamar(handler, { papel: "rh", corpo: status })).status, 403);
  assertEquals((await chamar(handler, { papel: "admin", corpo: status })).status, 200);
});
