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

const comColunas = (query: Record<string, unknown>) => ({ ...consulta("departamentos"), query });

Deno.test("cache: só coluna da própria tabela; tabela ligada e coluna fora da lista são recusadas", async () => {
  const ligadas = [
    "id,colaboradores(nome_completo,cpf)", "responsavel:colaboradores(*)", "*,colaboradores(*)", "id,cargos!inner(nome)",
    "nome_completo", "id,,nome", "id::text", "",
  ];
  for (const select of ligadas) {
    const r = await chamar(handler, { papel: "rh", corpo: comColunas({ select }) });
    assertEquals([select, r.status, r.tabelas], [select, 422, []]);
  }
  for (const orderBy of ["colaboradores(cpf)", "cpf"]) {
    const r = await chamar(handler, { papel: "rh", corpo: comColunas({ select: "id", orderBy }) });
    assertEquals([orderBy, r.status, r.tabelas], [orderBy, 422, []]);
  }
});

Deno.test("cache: sem pedir coluna, sai a lista fechada e sempre da empresa conferida", async () => {
  const r = await chamar(handler, { papel: "rh", corpo: { ...consulta("colaboradores"), query: { limit: 7 } } });
  const pedido = r.acessos[0].filtros;
  const colunas = pedido.get("select")!.split(",");
  const sigilosas = ["*", "cpf", "rg", "pis_pasep", "salario_base", "agencia", "conta", "pix_chave", "email", "celular"];
  assertEquals(colunas.filter((c) => sigilosas.includes(c) || !/^[a-z_]+$/.test(c)), []);
  assertEquals(pedido.get("empresa_id"), `eq.${EMPRESA}`);
  const ok = await chamar(handler, { papel: "rh", corpo: comColunas({ select: "id, nome", orderBy: "nome" }) });
  assertEquals([ok.status, ok.acessos[0].filtros.get("select"), ok.acessos[0].filtros.get("order")], [200, "id,nome", "nome.asc"]);
});
