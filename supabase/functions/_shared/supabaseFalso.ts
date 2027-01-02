// Apoio de teste: roda o handler real de uma função contra um Supabase de mentira,
// por papel, e anota cada tabela lida ou gravada. Quem é recusado não pode chegar a nenhuma.
const BASE = "http://supabase.teste";
export const EMPRESA = "11111111-1111-4111-8111-111111111111";
export const OUTRA_EMPRESA = "22222222-2222-4222-8222-222222222222";
export const PESSOA = "33333333-3333-4333-8333-333333333333";

export type Papel = "comum" | "gestor" | "rh" | "admin";
export const USUARIO: Record<Papel, string> = {
  comum: "aaaaaaaa-0000-4000-8000-000000000001",
  gestor: "aaaaaaaa-0000-4000-8000-000000000002",
  rh: "aaaaaaaa-0000-4000-8000-000000000003",
  admin: "aaaaaaaa-0000-4000-8000-000000000004",
};

type Handler = (req: Request) => Response | Promise<Response>;
export interface Acesso { metodo: string; tabela: string; filtros: URLSearchParams; corpo: unknown; cabecalhos: Headers }
interface Pedido {
  papel?: Papel; // sem papel = sem sessão
  /** Nível do segundo fator no token; padrão aal2 (o gate de MFA tem teste próprio). */
  aal?: "aal1" | "aal2";
  corpo?: unknown;
  ambiente?: Record<string, string>;
  /** Linhas de cada tabela ou retorno de rpc; o que não vier responde vazio. Um Response vai como está (erro do banco). */
  linhas?: (acesso: Acesso) => unknown;
  /** Tabela cuja leitura falha, para provar que o erro não passa calado. */
  falhaEm?: string;
}

const AMBIENTE = { SUPABASE_URL: BASE, SUPABASE_SERVICE_ROLE_KEY: "servico", SUPABASE_ANON_KEY: "publica" };

const AGORA = Math.floor(Date.now() / 1000);
/** JWT sem assinatura com o claim `aal`: por padrão aal2 (o gate de MFA tem teste próprio em aal2.test.ts). */
export function token(papel: Papel, aal: "aal1" | "aal2" = "aal2"): string {
  const b64 = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ aal, sub: USUARIO[papel], aud: "authenticated", role: "authenticated", iat: AGORA, exp: AGORA + 3600 })}.sig`;
}


async function comAmbiente<T>(extra: Record<string, string>, fazer: () => Promise<T>): Promise<T> {
  const novo = { ...AMBIENTE, ...extra };
  const antes = Object.keys(novo).map((k) => [k, Deno.env.get(k)] as const);
  for (const [k, v] of Object.entries(novo)) Deno.env.set(k, v);
  try {
    return await fazer();
  } finally {
    for (const [k, v] of antes) {
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
  }
}

/** Várias funções leem o ambiente na carga do módulo: importe por aqui. */
export async function carregar(modulo: () => Promise<unknown>): Promise<Handler> {
  return (await comAmbiente({}, modulo) as { handler: Handler }).handler;
}

export async function chamar(handler: Handler, p: Pedido) {
  const acessos: Acesso[] = [];
  const responder = async (entrada: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const req = new Request(entrada, init);
    const url = new URL(req.url);
    if (url.origin !== BASE) return new Response(null, { status: 599 });
    if (url.pathname === "/auth/v1/user") {
      return p.papel ? Response.json({ id: USUARIO[p.papel], aud: "authenticated", email: `${p.papel}@teste.invalid` }) : Response.json({}, { status: 401 });
    }
    const corpo = ["POST", "PATCH"].includes(req.method) ? await req.json().catch(() => null) : null;
    const args = (corpo ?? {}) as Record<string, unknown>;
    const daEmpresa = args._empresa_id === EMPRESA;
    switch (url.pathname.replace("/rest/v1/rpc/", "")) {
      case "edge_rate_limit_check":
        return Response.json({ allowed: true, current: 1, limit: args.p_limit, remaining: 1, reset: 0 });
      case "user_belongs_to_empresa":
        return Response.json(daEmpresa);
      case "is_admin":
        return Response.json(p.papel === "admin");
      case "has_role":
        return Response.json(p.papel === args._role);
      case "pode_gerir_rh_para":
        return Response.json(p.papel === "admin" || (p.papel === "rh" && daEmpresa));
      case "pode_gerir_pessoas_para":
        return Response.json(p.papel === "admin" || (["rh", "gestor"].includes(p.papel ?? "") && daEmpresa));
    }
    const acesso = { metodo: req.method, tabela: url.pathname.replace("/rest/v1/", ""), filtros: url.searchParams, corpo, cabecalhos: req.headers };
    acessos.push(acesso);
    if (p.falhaEm === acesso.tabela) return Response.json({ code: "XX000", message: "falha simulada" }, { status: 500 });
    const dado = p.linhas?.(acesso) ?? [];
    if (dado instanceof Response) return dado;
    const umaLinha = (req.headers.get("accept") ?? "").includes("vnd.pgrst.object");
    if (umaLinha && Array.isArray(dado)) {
      return dado.length === 1 ? Response.json(dado[0]) : Response.json({ code: "PGRST116" }, { status: 406 });
    }
    const total = Array.isArray(dado) ? dado.length : 0;
    return Response.json(dado, { status: req.method === "POST" ? 201 : 200, headers: { "content-range": `0-${total}/${total}` } });
  };

  const original = globalThis.fetch;
  globalThis.fetch = responder as typeof fetch;
  try {
    const res = await comAmbiente(p.ambiente ?? {}, async () =>
      await handler(
        new Request("http://localhost/funcao", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Origin: "https://departamento-pessoal-v3.vercel.app",
            ...(p.papel ? { Authorization: `Bearer ${token(p.papel, p.aal)}` } : {}),
          },
          body: JSON.stringify(p.corpo ?? {}),
        }),
      ));
    const texto = await res.text();
    let json;
    try {
      json = JSON.parse(texto);
    } catch { /* resposta sem JSON */ }
    return { status: res.status, json, acessos, tabelas: acessos.map((a) => `${a.metodo} ${a.tabela}`) };
  } finally {
    globalThis.fetch = original;
  }
}
