import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA, type Papel, PESSOA, USUARIO } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const batida = {
  id: "b1", colaborador_id: PESSOA, empresa_id: EMPRESA, tipo: "entrada", dispositivoId: "aparelho-1",
  timestamp: new Date(Date.now() - 3_600_000).toISOString(),
};

async function bater(papel: Papel, dono: string | null) {
  const linhas = (a: Acesso) => {
    if (a.metodo === "GET" && a.tabela === "colaboradores") return [{ id: PESSOA, empresa_id: EMPRESA, user_id: dono }];
    if (a.metodo === "GET" && a.tabela === "user_empresas") return [{ empresa_id: EMPRESA }];
    if (a.tabela.startsWith("rpc/")) return false;
    return a.metodo === "POST" ? [{ id: "nova" }] : [];
  };
  const r = await chamar(handler, { papel, corpo: { registros: [batida] }, linhas });
  return { ...r, gravou: r.tabelas.includes("POST batidas_ponto") };
}

Deno.test("ponto offline: a pessoa registra o próprio ponto", async () => {
  const r = await bater("comum", USUARIO.comum);
  assertEquals([r.status, r.json.error_count, r.gravou], [200, 0, true]);
});

Deno.test("ponto offline: colega não registra e a batida continua na fila do aparelho", async () => {
  const r = await bater("comum", USUARIO.gestor);
  assertEquals([r.status, r.json.success_count, r.gravou], [200, 0, false]);
  assertEquals(r.json.details.map((d: { id: string; code: string }) => [d.id, d.code]), [["b1", "FORBIDDEN"]]);
});

Deno.test("ponto offline: RH, gestor e administrador registram pela pessoa", async () => {
  for (const papel of ["rh", "gestor", "admin"] as const) {
    const r = await bater(papel, null);
    assertEquals([papel, r.json.error_count, r.gravou], [papel, 0, true]);
  }
});

Deno.test("ponto offline: recusa é só do item; o resto do lote entra", async () => {
  const OUTRA = "44444444-4444-4444-8444-444444444444", FANTASMA = "55555555-5555-4555-8555-555555555555";
  const registros = [
    { ...batida, id: "de-outra-empresa", colaborador_id: OUTRA },
    { ...batida, id: "inexistente", colaborador_id: FANTASMA },
    { ...batida, id: "id-malformado", colaborador_id: "nao-e-uuid" },
    { ...batida, id: "propria" },
  ];
  const linhas = (a: Acesso) => {
    if (a.metodo === "GET" && a.tabela === "colaboradores") {
      // O banco recusa a consulta inteira quando um id nao e uuid.
      if (a.filtros.get("id")?.includes("nao-e-uuid")) throw new Error("22P02");
      return [
        { id: PESSOA, empresa_id: EMPRESA, user_id: USUARIO.comum },
        { id: OUTRA, empresa_id: "66666666-6666-4666-8666-666666666666", user_id: null },
      ];
    }
    if (a.metodo === "GET" && a.tabela === "user_empresas") return [{ empresa_id: EMPRESA }];
    if (a.tabela.startsWith("rpc/")) return false;
    return a.metodo === "POST" ? [{ id: "nova" }] : [];
  };
  const r = await chamar(handler, { papel: "comum", corpo: { registros }, linhas });
  assertEquals([r.status, r.json.success_count], [200, 1]);
  assertEquals(r.json.details.map((d: { id: string; code: string }) => [d.id, d.code]), [
    ["de-outra-empresa", "TENANT_MISMATCH"], ["inexistente", "TENANT_MISMATCH"],
  ]);
  assertEquals(r.json.rejected_invalid_payload.map((d: { id: string }) => d.id), ["id-malformado"]);
});
