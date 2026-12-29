import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA, USUARIO } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const envio = {
  action: "enviar", empresaId: EMPRESA, destinatarios: [{ user_id: USUARIO.gestor }], assunto: "Aviso", conteudo: "Texto",
};
const linhas = (a: Acesso) => [{ id: "n1", user_id: USUARIO.gestor, tabela: a.tabela }];

Deno.test("notificacao: só RH e administrador enviam em nome do sistema", async () => {
  for (const papel of ["comum", "gestor"] as const) {
    const r = await chamar(handler, { papel, corpo: envio, linhas });
    assertEquals([papel, r.status, r.tabelas], [papel, 403, []]);
  }
  for (const papel of ["rh", "admin"] as const) {
    const r = await chamar(handler, { papel, corpo: envio, linhas });
    assertEquals([papel, r.status, r.json.enviadas], [papel, 200, 1]);
  }
});

Deno.test("notificacao: cada um continua lendo só as próprias", async () => {
  const r = await chamar(handler, { papel: "comum", corpo: { action: "listar", empresaId: EMPRESA }, linhas });
  assertEquals([r.status, r.acessos[0].filtros.get("user_id")], [200, `eq.${USUARIO.comum}`]);
});
