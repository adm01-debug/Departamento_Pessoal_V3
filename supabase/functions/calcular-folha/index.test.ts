// Etapa 275 do QA: este arquivo era um teste via `fetch` contra
// `localhost:54321`, protegido por `RUN_LOCAL_EDGE_TESTS`. Como nenhum workflow
// define essa variável, os 2 testes nunca rodaram — e nunca acusaram que a
// expectativa estava errada: esperava 400 "obrigatórios" numa requisição sem
// `Authorization`, que o handler recusa antes com 401 UNAUTHORIZED.
//
// Agora o teste importa o `handler` real (padrão da etapa 277) e exercita só as
// guardas que decidem ANTES de qualquer chamada ao Supabase — sem rede, sem banco.
import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { handler } from "./index.ts";

const ORIGIN = "https://departamento-pessoal-v3.vercel.app";

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/calcular-folha", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, ...headers },
    body: JSON.stringify(body),
  });
}

Deno.test("calcular-folha: OPTIONS responde pré-flight com CORS", async () => {
  const res = await handler(new Request("http://localhost/calcular-folha", { method: "OPTIONS" }));
  assertEquals(res.status, 200);
  assert(res.headers.get("access-control-allow-origin") !== null);
});

Deno.test("calcular-folha: sem Bearer responde 401 UNAUTHORIZED", async () => {
  const res = await handler(post({ empresa_id: "00000000-0000-0000-0000-000000000000", competencia: "2024-01" }));
  assertEquals(res.status, 401);
  const body = await res.json();
  assertEquals(body.error.code, "UNAUTHORIZED");
});

Deno.test("calcular-folha: Origin fora da allowlist responde 403 (CSRF)", async () => {
  const res = await handler(
    post(
      { empresa_id: "00000000-0000-0000-0000-000000000000", competencia: "2024-01" },
      { Origin: "https://site-malicioso.example", Authorization: "Bearer token-qualquer" },
    ),
  );
  assertEquals(res.status, 403);
  const body = await res.json();
  assert(String(body.error).includes("origin not allowed"));
});

Deno.test("calcular-folha: sem Origin/Referer responde 403 (CSRF fail-closed)", async () => {
  const req = new Request("http://localhost/calcular-folha", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer token-qualquer" },
    body: JSON.stringify({ empresa_id: "00000000-0000-0000-0000-000000000000", competencia: "2024-01" }),
  });
  const res = await handler(req);
  assertEquals(res.status, 403);
  const body = await res.json();
  assert(String(body.error).includes("missing Origin/Referer"));
});
