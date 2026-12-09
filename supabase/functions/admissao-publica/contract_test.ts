import { assertEquals, assertNotEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { handler } from "./index.ts";

// Etapa 277 — contrato da única Edge Function pública sem JWT
// (`supabase/config.toml`: verify_jwt = false) e sem teste.
//
// Testes puros: chamam o handler direto, sem `fetch` e sem rede. Só o que decide
// antes de tocar o banco/Storage é exercitado aqui (preflight, origem, CSRF e
// método); o caminho com token de admissão continua coberto por E2E.

const ORIGEM_PERMITIDA = "https://departamento-pessoal-v3.vercel.app";
const ORIGEM_PROIBIDA = "https://atacante.exemplo.com";

function requisicao(method: string, headers: Record<string, string> = {}): Request {
  return new Request("https://frjbfeamybqsejlvmqbl.supabase.co/functions/v1/admissao-publica", {
    method,
    headers,
  });
}

Deno.test("preflight de origem permitida devolve 204 com CORS ecoado", async () => {
  const res = await handler(requisicao("OPTIONS", { origin: ORIGEM_PERMITIDA }));
  assertEquals(res.status, 204);
  assertEquals(res.headers.get("access-control-allow-origin"), ORIGEM_PERMITIDA);
  assertEquals(res.headers.get("access-control-allow-methods")?.includes("POST"), true);
});

Deno.test("preflight de origem proibida devolve 403 e não libera CORS", async () => {
  const res = await handler(requisicao("OPTIONS", { origin: ORIGEM_PROIBIDA }));
  assertEquals(res.status, 403);
  assertEquals(res.headers.get("access-control-allow-origin"), null);
});

Deno.test("POST de origem proibida devolve 403 FORBIDDEN_ORIGIN", async () => {
  const res = await handler(requisicao("POST", { origin: ORIGEM_PROIBIDA }));
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error.code, "FORBIDDEN_ORIGIN");
});

Deno.test("POST sem Origin nem Referer é barrado pelo CSRF antes de qualquer escrita", async () => {
  const res = await handler(requisicao("POST"));
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error, "CSRF: missing Origin/Referer header");
  // A rota é anônima: nenhuma falha de contrato pode virar 200.
  assertNotEquals(res.status, 200);
});

Deno.test("POST de origem permitida sem double-submit é recusado quando o CSRF está em enforce", async () => {
  Deno.env.set("CSRF_DOUBLE_SUBMIT", "enforce");
  try {
    const res = await handler(requisicao("POST", { origin: ORIGEM_PERMITIDA }));
    assertEquals(res.status, 403);
    const body = await res.json();
    // O gate de CSRF responde no formato compacto { error, code }, não no
    // envelope { error: { code } } de createErrorResponse.
    assertEquals(body.code, "CSRF_TOKEN_MISSING");
  } finally {
    Deno.env.delete("CSRF_DOUBLE_SUBMIT");
  }
});

Deno.test("POST com cookie e header de CSRF divergentes devolve 403 em enforce", async () => {
  // Fora de `enforce` o par cookie×header não é comparado: a SPA da Vercel
  // chama `*.supabase.co` de outra origem e o cookie emitido na origem do app
  // nunca chega — comparar ali reprovava toda chamada (incidente 09/12/2026).
  Deno.env.set("CSRF_DOUBLE_SUBMIT", "enforce");
  try {
    const res = await handler(
      requisicao("POST", {
        origin: ORIGEM_PERMITIDA,
        "x-csrf-token": "token-do-header",
        cookie: "csrf_token=token-do-cookie",
      }),
    );
    assertEquals(res.status, 403);
    const body = await res.json();
    assertEquals(body.error, "CSRF: token mismatch");
  } finally {
    Deno.env.delete("CSRF_DOUBLE_SUBMIT");
  }
});

Deno.test("GET na origem permitida devolve 405 METHOD_NOT_ALLOWED", async () => {
  // GET dispensa o CSRF, então o gate de método é o que responde.
  const res = await handler(requisicao("GET", { origin: ORIGEM_PERMITIDA }));
  assertEquals(res.status, 405);
  const body = await res.json();
  assertEquals(body.error.code, "METHOD_NOT_ALLOWED");
});

Deno.test("mutação sem Origin morre no CSRF antes do gate de método", async () => {
  // Ordem do contrato: preflight → origem → CSRF → método. Uma mutação anônima
  // sem Origin recebe 403 do CSRF, nunca 405.
  for (const method of ["PUT", "PATCH", "DELETE"]) {
    const res = await handler(requisicao(method));
    assertEquals(res.status, 403, `${method} deveria ser 403`);
    const body = await res.json();
    assertEquals(body.error, "CSRF: missing Origin/Referer header");
  }
});
