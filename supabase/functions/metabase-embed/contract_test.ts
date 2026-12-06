import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { assinarDashboard, handler } from "./index.ts";

function decodificar(parte: string): unknown {
  const b64 = parte.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "=")));
}

Deno.test("assinarDashboard emite JWT HS256 com resource.dashboard e exp futuro", async () => {
  const token = await assinarDashboard("https://mb.exemplo.com", "segredo", 7, 600);
  const [header, payload, assinatura] = token.split(".");
  assertEquals(token.split(".").length, 3);
  assertEquals(decodificar(header), { alg: "HS256", typ: "JWT" });
  const corpo = decodificar(payload) as { resource: { dashboard: number }; exp: number };
  assertEquals(corpo.resource.dashboard, 7);
  const restante = corpo.exp - Math.floor(Date.now() / 1000);
  assertEquals(restante > 590 && restante <= 600, true);
  assertEquals(/^[A-Za-z0-9_-]+$/.test(assinatura), true, "assinatura deve ser base64url sem padding");
});

Deno.test("assinarDashboard muda a assinatura quando o secret muda", async () => {
  const a = await assinarDashboard("https://mb.exemplo.com", "segredo-a", 1, 60);
  const b = await assinarDashboard("https://mb.exemplo.com", "segredo-b", 1, 60);
  assertEquals(a.split(".")[2] === b.split(".")[2], false);
});

Deno.test("handler exige Bearer antes de qualquer trabalho", async () => {
  const semAuth = await handler(new Request("http://localhost/metabase-embed", { method: "POST" }));
  assertEquals(semAuth.status, 401);
  const getSemAuth = await handler(new Request("http://localhost/metabase-embed", { method: "GET" }));
  assertEquals(getSemAuth.status, 405);
  const preflight = await handler(new Request("http://localhost/metabase-embed", { method: "OPTIONS" }));
  assertEquals(preflight.status, 204);
});
