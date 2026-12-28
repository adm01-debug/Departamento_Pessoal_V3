import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { sha256Hex } from "../_shared/integrityHash.ts";
import { type Acesso, carregar, chamar, PESSOA } from "../_shared/supabaseFalso.ts";

const handler = await carregar(() => import("./index.ts"));
const TOKEN = "t".repeat(32);
const HASH = await sha256Hex(TOKEN);
// Colunas de admissao_tokens que a gravação usa e existem no banco.
const COLUNAS = ["contrato_assinado", "assinado_em", "assinatura_base64", "ip_assinatura"];
const linhas = (a: Acesso) =>
  a.tabela !== "admissao_tokens" || a.metodo === "PATCH" || a.filtros.get("token_hash") === `eq.${HASH}`
    ? [{ id: PESSOA, contrato_assinado: false, data_expiracao: "2999-01-01", admissoes: { nome: "Pessoa", cargo: "Cargo" } }]
    : [];
const verificar = { action: "verificar", tokenId: PESSOA };
const assinar = { action: "assinar", tokenId: PESSOA, assinaturaBase64: "a".repeat(60) };

Deno.test("assinaturaDigital: só o id não basta, tem de vir o token do link", async () => {
  for (const corpo of [verificar, assinar]) {
    assertEquals((await chamar(handler, { corpo, linhas })).status, 422);
    const errado = await chamar(handler, { corpo: { ...corpo, token: "x".repeat(32) }, linhas });
    assertEquals([errado.status, errado.tabelas.some((t) => t.startsWith("PATCH"))], [404, false]);
  }
});

Deno.test("assinaturaDigital: com o token do link confere e assina", async () => {
  assertEquals((await chamar(handler, { corpo: { ...verificar, token: TOKEN }, linhas })).json.data.valido, true);
  const r = await chamar(handler, { corpo: { ...assinar, token: TOKEN }, linhas });
  assertEquals(r.status, 200);
  assertEquals(Object.keys(r.acessos.find((a) => a.metodo === "PATCH")!.corpo as object), COLUNAS);
});

Deno.test("assinaturaDigital: a lista é do administrador e não leva o token do link", async () => {
  assertEquals((await chamar(handler, { papel: "rh", corpo: { action: "listar" }, linhas })).status, 403);
  const r = await chamar(handler, { papel: "admin", corpo: { action: "listar" }, linhas });
  assertEquals([r.status, /token/.test(r.acessos[0].filtros.get("select")!)], [200, false]);
});
