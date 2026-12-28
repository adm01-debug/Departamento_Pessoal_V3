import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { carregar, chamar, EMPRESA, OUTRA_EMPRESA } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const DO_RH = ["GET colaboradores", "GET esocial_eventos", "GET mv_folha_summary"];

Deno.test("metricas: saúde do sistema para todos; quadro, folha e eSocial só para RH", async () => {
  for (const papel of ["comum", "gestor"] as const) {
    const r = await chamar(handler, { papel, corpo: { empresaId: EMPRESA } });
    assertEquals([papel, r.status, r.tabelas.filter((t) => DO_RH.includes(t))], [papel, 200, []]);
    assertEquals([r.json.colaboradores, r.json.folha, r.json.esocial], [null, null, null]);
    assertEquals(r.json.monitoring.period_1h, true);
  }
  for (const papel of ["rh", "admin"] as const) {
    const r = await chamar(handler, { papel, corpo: { empresaId: EMPRESA } });
    assertEquals([papel, r.tabelas.filter((t) => DO_RH.includes(t)).sort()], [papel, DO_RH]);
    assertEquals([r.json.colaboradores.total, r.json.esocial.enviados], [0, 0]);
  }
});

Deno.test("metricas: outra empresa é recusada", async () => {
  const r = await chamar(handler, { papel: "rh", corpo: { empresaId: OUTRA_EMPRESA } });
  assertEquals([r.status, r.tabelas], [403, []]);
});
