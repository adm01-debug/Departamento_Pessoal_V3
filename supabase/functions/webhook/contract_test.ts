// Etapa 275 do QA: este arquivo era um teste de contrato via `fetch` contra
// `localhost:54321`, protegido por `RUN_LOCAL_EDGE_TESTS`. Como nenhum workflow
// define essa variável e o `supabase start` não existe neste repo, os 6 testes
// nunca rodaram — e por isso nunca acusaram que as expectativas estavam
// desatualizadas (esperavam 200 num webhook sem `WEBHOOK_SECRET`, que o handler
// recusa com 503 fail-closed).
//
// A correção segue o padrão da etapa 277 (`admissao-publica/contract_test.ts`):
// exercitar a decisão real importando as funções puras do módulo, sem rede e sem
// banco. `avaliarGuardaWebhook` é exatamente o bloco que o handler executa antes
// de tocar o Supabase, então o contrato de borda é o mesmo.
import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { avaliarGuardaWebhook } from "./index.ts";
import { webhookSchema } from "../_shared/schemas/common.ts";

const SECRET = "segredo-de-teste";
const AGORA = 1_760_000_000;
const CORPO = JSON.stringify({
  event_id: "evt-1",
  event: "user.created",
  data: { id: "123" },
  version: "v1",
});

async function assinar(payload: string, secret = SECRET): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const hex = Array.from(new Uint8Array(mac)).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `sha256=${hex}`;
}

function guarda(over: Partial<Parameters<typeof avaliarGuardaWebhook>[0]> = {}) {
  return avaliarGuardaWebhook({
    secret: SECRET,
    timestampHeader: null,
    signature: null,
    payloadText: CORPO,
    exigirTimestamp: true,
    janelaSegundos: 300,
    agoraSegundos: AGORA,
    ...over,
  });
}

Deno.test("webhook/contract: payload acima de 1 MiB reprova com 413 antes de olhar o secret", async () => {
  const v = await guarda({ payloadText: "x".repeat(1_048_577), secret: undefined });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.status, 413);
  assertEquals(v.code, "PAYLOAD_TOO_LARGE");
});

Deno.test("webhook/contract: sem WEBHOOK_SECRET reprova com 503 (fail-closed)", async () => {
  const v = await guarda({ secret: undefined });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.status, 503);
  assertEquals(v.code, "WEBHOOK_NOT_CONFIGURED");
});

Deno.test("webhook/contract: timestamp obrigatório ausente reprova com 401", async () => {
  const v = await guarda({ exigirTimestamp: true });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.status, 401);
  assertEquals(v.code, "TIMESTAMP_REQUIRED");
});

Deno.test("webhook/contract: timestamp não numérico reprova com 401 INVALID_TIMESTAMP", async () => {
  const v = await guarda({ timestampHeader: "ontem" });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.status, 401);
  assertEquals(v.code, "INVALID_TIMESTAMP");
});

Deno.test("webhook/contract: timestamp fora da janela de 300s reprova com 401 TIMESTAMP_EXPIRED", async () => {
  const ts = String(AGORA - 301);
  const v = await guarda({
    timestampHeader: ts,
    signature: await assinar(`${ts}.${CORPO}`),
  });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.status, 401);
  assertEquals(v.code, "TIMESTAMP_EXPIRED");
});

Deno.test("webhook/contract: assinatura ausente reprova com 401 INVALID_SIGNATURE", async () => {
  const v = await guarda({ timestampHeader: String(AGORA) });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.status, 401);
  assertEquals(v.code, "INVALID_SIGNATURE");
});

Deno.test("webhook/contract: assinatura de outro secret reprova com 401", async () => {
  const ts = String(AGORA);
  const v = await guarda({
    timestampHeader: ts,
    signature: await assinar(`${ts}.${CORPO}`, "secret-errado"),
  });
  assertEquals(v.ok, false);
  if (v.ok) return;
  assertEquals(v.code, "INVALID_SIGNATURE");
});

Deno.test("webhook/contract: timestamp + assinatura válidos passam", async () => {
  const ts = String(AGORA);
  const v = await guarda({
    timestampHeader: ts,
    signature: await assinar(`${ts}.${CORPO}`),
  });
  assertEquals(v.ok, true);
});

Deno.test("webhook/contract: schema exige event_id (payload sem ele não passa do contrato)", () => {
  const r = webhookSchema.safeParse({ event: "user.created", data: { id: "1" } });
  assertEquals(r.success, false);
  const r2 = webhookSchema.safeParse({ event_id: "evt-1", event: "user.created", data: { id: "1" } });
  assertEquals(r2.success, true);
});
