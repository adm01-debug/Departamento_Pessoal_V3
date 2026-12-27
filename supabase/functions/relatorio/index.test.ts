// O relatório confere o papel de quem pede: o handler real roda contra um
// Supabase de mentira, para provar também que quem é recusado não chega à leitura.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";

const BASE = "http://supabase.teste";
const EMPRESA = "11111111-1111-4111-8111-111111111111";
const OUTRA_EMPRESA = "22222222-2222-4222-8222-222222222222";

// SUPABASE_URL é lida na carga do módulo: define, importa e devolve o ambiente.
const VARIAVEIS = { SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: "servico", SUPABASE_ANON_KEY: "publica" };
const antes = Object.keys(VARIAVEIS).map((k) => [k, Deno.env.get(k)] as const);
for (const [k, v] of Object.entries(VARIAVEIS)) Deno.env.set(k, v);
const { handler } = await import("./index.ts");
for (const [k, v] of antes) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);

type Papel = "comum" | "gestor" | "rh" | "admin";

/** Atende as chamadas do supabase-js e anota cada tabela lida ou gravada. */
async function pedir(papel: Papel, corpo: Record<string, unknown>) {
  const tabelas: string[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (entrada: string | URL | Request, init?: RequestInit) => {
    const req = new Request(entrada, init);
    const caminho = new URL(req.url).pathname;
    const json = (dado: unknown, status = 200) => Response.json(dado, { status });
    if (caminho === "/auth/v1/user") return json({ id: `u-${papel}`, aud: "authenticated" });
    const args = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    switch (caminho) {
      case "/rest/v1/rpc/edge_rate_limit_check":
        return json({ allowed: true, current: 1, limit: args.p_limit, remaining: 9, reset: 0 });
      case "/rest/v1/rpc/user_belongs_to_empresa":
        return json(true);
      case "/rest/v1/rpc/is_admin":
        return json(papel === "admin");
      case "/rest/v1/rpc/pode_gerir_rh_para":
        return json(papel === "rh" && args._empresa_id === EMPRESA);
      case "/rest/v1/rpc/pode_gerir_pessoas_para":
        return json(papel === "rh" || papel === "gestor");
    }
    tabelas.push(caminho.replace("/rest/v1/", ""));
    return req.method === "POST" ? new Response(null, { status: 201 }) : json([{ id: "linha" }]);
  };
  try {
    const res = await handler(
      new Request("http://localhost/relatorio", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://departamento-pessoal-v3.vercel.app",
          Authorization: "Bearer sessao",
        },
        body: JSON.stringify(corpo),
      }),
    );
    return { status: res.status, texto: await res.text(), tabelas };
  } finally {
    globalThis.fetch = original;
  }
}

const PERIODO = { dataInicio: "2026-12-01", dataFim: "2026-12-31" };
const PEDIDOS: Record<string, unknown>[] = [
  { tipo: "folha", competencia: "2026-12" },
  { tipo: "ponto", ...PERIODO },
  { tipo: "ferias", ...PERIODO },
  { tipo: "colaboradores", status: "todos" },
  { tipo: "auditoria", ...PERIODO },
];

for (const formato of ["json", "csv"]) {
  for (const pedido of PEDIDOS) {
    Deno.test(`relatorio ${pedido.tipo} em ${formato}: só RH e administrador recebem`, async () => {
      const corpo = { ...pedido, formato, empresaId: EMPRESA };
      for (const papel of ["comum", "gestor"] as const) {
        const r = await pedir(papel, corpo);
        assertEquals([papel, r.status, r.tabelas], [papel, 403, []]);
        assertEquals(JSON.parse(r.texto).error.code, "FORBIDDEN");
      }
      for (const papel of ["rh", "admin"] as const) {
        const r = await pedir(papel, corpo);
        assertEquals([papel, r.status], [papel, 200]);
        assertEquals(r.tabelas.length, 2); // o dado e o registro de auditoria
      }
    });
  }
}

Deno.test("relatorio: RH de uma empresa não recebe o de outra", async () => {
  const r = await pedir("rh", { tipo: "folha", competencia: "2026-12", empresaId: OUTRA_EMPRESA });
  assertEquals([r.status, r.tabelas], [403, []]);
});
