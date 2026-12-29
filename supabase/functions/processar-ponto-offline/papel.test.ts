import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA, type Papel, PESSOA, USUARIO } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const batida = {
  id: "b1", colaborador_id: PESSOA, empresa_id: EMPRESA, tipo: "entrada", dispositivoId: "aparelho-1",
  timestamp: new Date(Date.now() - 3_600_000).toISOString(),
};

// O banco responde quem decide o ajuste: RH e administrador, e o gestor quando a batida não é dele.
const decide = (papel: Papel, dono: string | null) => ["rh", "admin"].includes(papel) || (papel === "gestor" && dono !== USUARIO.gestor);

async function bater(papel: Papel, dono: string | null, extra: (a: Acesso) => unknown = () => undefined) {
  const linhas = (a: Acesso) => {
    const resposta = extra(a);
    if (resposta !== undefined) return resposta;
    if (a.tabela === "rpc/pode_decidir_ajuste_ponto") return decide(papel, dono);
    if (a.metodo === "GET" && a.tabela === "colaboradores") return [{ id: PESSOA, empresa_id: EMPRESA, user_id: dono }];
    if (a.metodo === "GET" && a.tabela === "user_empresas") return [{ empresa_id: EMPRESA }];
    if (a.tabela.startsWith("rpc/")) return false;
    return a.metodo === "POST" ? [{ id: "nova" }] : [];
  };
  const r = await chamar(handler, { papel, corpo: { registros: [batida] }, linhas });
  const pedido = r.acessos.find((a) => a.metodo === "POST" && a.tabela === "solicitacoes_ajuste_ponto")?.corpo as Record<string, unknown> | undefined;
  return { ...r, gravou: r.tabelas.includes("POST batidas_ponto"), pedido };
}

Deno.test("ponto offline: o da própria pessoa vira pedido de ajuste, com o horário do aparelho", async () => {
  for (const [papel, dono] of [["comum", USUARIO.comum], ["gestor", USUARIO.gestor]] as const) {
    const r = await bater(papel, dono);
    assertEquals([papel, r.status, r.json.error_count, r.gravou], [papel, 200, 0, false]);
    assertEquals(r.json.aguardando_aprovacao, [{ id: "b1" }]);
    assertEquals([r.pedido?.status, r.pedido?.colaborador_id, r.pedido?.tipo_ponto], ["pendente", PESSOA, "entrada"]);
  }
});

Deno.test("ponto offline: reenviar a fila não repete o pedido", async () => {
  const r = await bater("comum", USUARIO.comum, (a) => a.metodo === "GET" && a.tabela === "solicitacoes_ajuste_ponto" ? [{ id: "ja-pedido" }] : undefined);
  assertEquals([r.json.success_count, r.pedido], [1, undefined]);
  assertEquals(r.json.aguardando_aprovacao, [{ id: "b1" }]);
});

Deno.test("ponto offline: quem usa o relógio da unidade não gera pedido", async () => {
  const r = await bater("comum", USUARIO.comum, (a) => a.tabela === "rpc/ponto_rep_colaborador_usa_relogio" ? true : undefined);
  assertEquals([r.json.success_count, r.gravou, r.pedido, r.json.rejected_usa_relogio.length], [0, false, undefined, 1]);
});

Deno.test("ponto offline: período fechado não perde o horário, vira pedido", async () => {
  const fechado = () => Response.json({ code: "23514", message: "Período de ponto fechado: a batida não pode ser incluída." }, { status: 400 });
  const r = await bater("rh", null, (a) => a.metodo === "POST" && a.tabela === "batidas_ponto" ? fechado() : undefined);
  assertEquals([r.json.success_count, r.json.error_count, r.pedido?.status], [1, 0, "pendente"]);
});

Deno.test("ponto offline: colega não registra e a batida continua na fila do aparelho", async () => {
  const r = await bater("comum", USUARIO.gestor);
  assertEquals([r.status, r.json.success_count, r.gravou], [200, 0, false]);
  assertEquals(r.json.details.map((d: { id: string; code: string }) => [d.id, d.code]), [["b1", "FORBIDDEN"]]);
});

Deno.test("ponto offline: RH e administrador registram pela pessoa; o gestor não", async () => {
  const gestor = await bater("gestor", null);
  assertEquals([gestor.json.success_count, gestor.gravou, gestor.json.details[0].code], [0, false, "FORBIDDEN"]);
  for (const papel of ["rh", "admin"] as const) {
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
