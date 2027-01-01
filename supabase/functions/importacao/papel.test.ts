import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { type Acesso, carregar, chamar, EMPRESA, PESSOA, token, USUARIO } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const DE_FORA = "44444444-4444-4444-8444-444444444444";
const TABELAS = ["colaboradores", "departamentos", "cargos", "beneficios", "dependentes", "contatos_emergencia", "documentos"];
const pedido = (tabela: string, extra: Record<string, unknown> = {}, pessoa = PESSOA) => ({
  action: "importar", tabela, dados: [{ nome: "Linha", colaborador_id: pessoa }], ...extra,
});
// Só PESSOA é da empresa.
const linhas = (a: Acesso) => {
  if (a.tabela !== "colaboradores" || a.metodo !== "GET") return [{ id: "nova" }];
  return a.filtros.get("empresa_id") === `eq.${EMPRESA}` && a.filtros.get("id")?.includes(PESSOA) ? [{ id: PESSOA }] : [];
};

for (const tabela of TABELAS) {
  Deno.test(`importacao ${tabela}: exige empresa e papel de RH`, async () => {
    for (const papel of ["comum", "gestor", "rh"] as const) {
      const semEmpresa = await chamar(handler, { papel, corpo: pedido(tabela), linhas });
      assertEquals([papel, semEmpresa.status, semEmpresa.tabelas], [papel, 422, []]);
    }
    for (const papel of ["comum", "gestor"] as const) {
      const r = await chamar(handler, { papel, corpo: pedido(tabela, { empresaId: EMPRESA }), linhas });
      assertEquals([papel, r.status, r.tabelas], [papel, 403, []]);
    }
  });

  Deno.test(`importacao ${tabela}: RH grava para pessoa da empresa e não para a de fora`, async () => {
    const daEmpresa = await chamar(handler, { papel: "rh", corpo: pedido(tabela, { empresaId: EMPRESA }), linhas });
    assertEquals(daEmpresa.status, 200);
    const gravado = daEmpresa.acessos.find((a) => a.metodo === "POST" && a.tabela === tabela)?.corpo as Record<string, unknown>[];
    const porPessoa = ["dependentes", "contatos_emergencia"].includes(tabela);
    assertEquals(gravado[0].empresa_id, porPessoa ? undefined : EMPRESA);

    const deFora = await chamar(handler, { papel: "rh", corpo: pedido(tabela, { empresaId: EMPRESA }, DE_FORA), linhas });
    assertEquals([deFora.status, deFora.tabelas.includes(`POST ${tabela}`)], [403, false]);
  });
}

Deno.test("importacao: dependente sem a pessoa informada é recusado", async () => {
  const corpo = { action: "importar", tabela: "dependentes", empresaId: EMPRESA, dados: [{ nome: "Linha" }] };
  const r = await chamar(handler, { papel: "rh", corpo, linhas });
  assertEquals([r.status, r.tabelas], [422, []]);
});

Deno.test("importacao: pessoa vazia não derruba; identificador inválido é recusado com o motivo", async () => {
  const importar = (tabela: string, linha: Record<string, unknown>) =>
    chamar(handler, { papel: "rh", linhas, corpo: { action: "importar", tabela, empresaId: EMPRESA, dados: [{ nome: "L", ...linha }] } });
  for (const vazio of [null, "", "   "]) {
    const doc = await importar("documentos", { colaborador_id: vazio });
    assertEquals([vazio, doc.status], [vazio, 200]);
    const gravado = doc.acessos.find((a) => a.metodo === "POST" && a.tabela === "documentos")!.corpo as Record<string, unknown>[];
    assertEquals("colaborador_id" in gravado[0], false);
    assertEquals([vazio, (await importar("dependentes", { colaborador_id: vazio })).status], [vazio, 422]);
  }
  for (const invalido of ["abc", 7, { id: 1 }]) {
    const r = await importar("documentos", { colaborador_id: invalido });
    assertEquals([r.status, r.tabelas], [422, []]);
  }
});

Deno.test("importacao: responsável e gestor também têm de ser da empresa", async () => {
  for (const [tabela, coluna] of [["departamentos", "responsavel_id"], ["departamentos", "gestor_id"], ["colaboradores", "supervisor_id"]]) {
    const corpo = (id: string) => ({ action: "importar", tabela, empresaId: EMPRESA, dados: [{ nome: "L", [coluna]: id }] });
    const fora = await chamar(handler, { papel: "rh", corpo: corpo(DE_FORA), linhas });
    assertEquals([coluna, fora.status, fora.tabelas.includes(`POST ${tabela}`)], [coluna, 403, false]);
    assertEquals([coluna, (await chamar(handler, { papel: "rh", corpo: corpo(PESSOA), linhas })).status], [coluna, 200]);
  }
});

Deno.test("importacao: pessoa entra com a conta de quem importa; o resto, com a de serviço dizendo quem pediu", async () => {
  for (const [tabela, conta] of [["colaboradores", `Bearer ${token("rh")}`], ["cargos", "Bearer servico"]]) {
    const r = await chamar(handler, { papel: "rh", corpo: pedido(tabela, { empresaId: EMPRESA }), linhas });
    const gravou = r.acessos.find((a) => a.metodo === "POST" && a.tabela === tabela)!;
    assertEquals([tabela, gravou.cabecalhos.get("authorization")], [tabela, conta]);
    if (tabela === "cargos") assertEquals(gravou.cabecalhos.get("x-solicitante"), USUARIO.rh);
  }
});

Deno.test("importacao: a planilha não liga conta a cadastro nem traz o cadastro de quem importa", async () => {
  const importar = (papel: "rh" | "admin", linha: Record<string, unknown>) =>
    chamar(handler, {
      papel,
      corpo: { action: "importar", tabela: "colaboradores", empresaId: EMPRESA, dados: [{ nome: "A" }, { nome: "B", ...linha }] },
      linhas: (a) => a.filtros.get("user_id") === `eq.${USUARIO.rh}` ? [{ cpf: "111.444.777-35", email: null, email_corporativo: "rh@empresa.invalid", email_pessoal: null }] : linhas(a),
    });
  const gravou = (r: Awaited<ReturnType<typeof importar>>) => r.tabelas.includes("POST colaboradores");
  for (const papel of ["rh", "admin"] as const) {
    const r = await importar(papel, { user_id: USUARIO.rh });
    assertEquals([papel, r.status, gravou(r)], [papel, 422, false]);
  }
  for (const linha of [{ email: " RH@teste.invalid " }, { email_pessoal: "rh@empresa.invalid" }, { cpf: "11144477735" }]) {
    const r = await importar("rh", linha);
    assertEquals([linha, r.status, gravou(r)], [linha, 403, false]);
    assertEquals([linha, (await importar("admin", linha)).status], [linha, 200]);
  }
  const outra = await importar("rh", { email: "outra@teste.invalid", cpf: "52998224725", created_by: USUARIO.admin, metadata: "x", user_id: "" });
  const linhaGravada = (outra.acessos.find((a) => a.metodo === "POST" && a.tabela === "colaboradores")!.corpo as Record<string, unknown>[])[1];
  assertEquals([outra.status, "created_by" in linhaGravada, "metadata" in linhaGravada, "user_id" in linhaGravada], [200, false, false, false]);
});
