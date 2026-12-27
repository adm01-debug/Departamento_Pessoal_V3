import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const linhas = (a: Acesso) => a.tabela === "user_empresas" ? [{ empresa_id: EMPRESA }] : [{ codigo: "1" }];

Deno.test("tabelas-dominio: feriados e rubricas saem só as gerais e as da empresa de quem pede", async () => {
  for (const type of ["feriados", "rubricas"]) {
    const semSessao = await chamar(handler, { corpo: { type }, linhas });
    assertEquals([type, semSessao.status, semSessao.tabelas], [type, 401, []]);
    const r = await chamar(handler, { papel: "comum", corpo: { type }, linhas });
    assertEquals([r.status, r.acessos.at(-1)!.filtros.get("or")], [200, `(empresa_id.is.null,empresa_id.in.(${EMPRESA}))`]);
  }
});

Deno.test("tabelas-dominio: tabelas oficiais continuam sem sessão", async () => {
  assertEquals((await chamar(handler, { corpo: { type: "cbo" }, linhas })).status, 200);
});
