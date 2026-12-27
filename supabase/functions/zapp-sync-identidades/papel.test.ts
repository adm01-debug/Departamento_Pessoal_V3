import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA, OUTRA_EMPRESA, type Papel } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const ambiente = { ZAPP_MENSAGENS_URL: "https://zapp.teste/entrada", ZAPP_MENSAGENS_SECRET: "segredo-de-teste" };

async function sincronizar(papel: Papel, empresas: string[]) {
  const linhas = (a: Acesso) => {
    if (a.tabela === "rpc/get_user_scope_empresas") return "_user_id" in (a.corpo as object) ? empresas : { code: "PGRST202" };
    return a.tabela === "colaboradores" ? [{ id: "p1", nome_completo: "Pessoa", email: "p@teste.com", status: "ativo" }] : [];
  };
  const r = await chamar(handler, { papel, ambiente, corpo: {}, linhas });
  return { status: r.status, leuPessoas: r.tabelas.includes("GET colaboradores") };
}

Deno.test("zapp-sync sem empresa: só envia quem é RH em todas as suas empresas", async () => {
  for (const papel of ["comum", "gestor"] as const) {
    assertEquals(await sincronizar(papel, [EMPRESA]), { status: 403, leuPessoas: false });
  }
  assertEquals(await sincronizar("rh", [EMPRESA, OUTRA_EMPRESA]), { status: 403, leuPessoas: false });
  assertEquals((await sincronizar("rh", [EMPRESA])).leuPessoas, true);
});
