import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { carregar, chamar, EMPRESA, OUTRA_EMPRESA } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const ambiente = { METABASE_SITE_URL: "https://paineis.teste", METABASE_SECRET_KEY: "segredo-de-teste" };

Deno.test("metabase-embed: link do painel só para RH e administrador", async () => {
  for (const papel of ["comum", "gestor"] as const) {
    const r = await chamar(handler, { papel, ambiente, corpo: { empresaId: EMPRESA, dashboardId: 1 } });
    assertEquals([papel, r.status, r.json.token], [papel, 403, undefined]);
  }
  for (const papel of ["rh", "admin"] as const) {
    const r = await chamar(handler, { papel, ambiente, corpo: { empresaId: EMPRESA, dashboardId: 1 } });
    assertEquals([papel, r.status, r.json.metabaseOk], [papel, 200, true]);
  }
  const outra = await chamar(handler, { papel: "rh", ambiente, corpo: { empresaId: OUTRA_EMPRESA, dashboardId: 1 } });
  assertEquals(outra.status, 403);
});
