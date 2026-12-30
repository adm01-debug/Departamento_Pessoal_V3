import { assertEquals } from "https://deno.land/std@0.208.0/assert/mod.ts";
import { ehAmbienteLocal, origensExtrasPermitidas, parseJsonBody, validateRequest } from "./contract.ts";
import { z } from "https://deno.land/x/zod@v3.23.8/mod.ts";

const PROD_URL = "https://projeto.supabase.co";

// QA-057 (CI-18): o modo "dev local" só pode ligar com sinal POSITIVO de
// ambiente. Antes, bastava DEFINIR `EXTRA_ALLOWED_LOCAL_PORTS` no projeto de
// produção para `IS_LOCAL_DEV` virar `true` e `http://localhost:<porta>`
// passar a ser origem aceita — porta de entrada para roubo de sessão.
Deno.test("QA-057: URL de produção sem sinal de ambiente não liga o modo local", () => {
  assertEquals(ehAmbienteLocal({ supabaseUrl: PROD_URL, supabaseEnv: "", dpEnv: "" }), false);
  assertEquals(ehAmbienteLocal({ supabaseUrl: PROD_URL, supabaseEnv: "production", dpEnv: "production" }), false);
});

Deno.test("QA-057: URL do Supabase em localhost é sinal positivo", () => {
  assertEquals(ehAmbienteLocal({ supabaseUrl: "http://localhost:54321", supabaseEnv: "", dpEnv: "" }), true);
  assertEquals(ehAmbienteLocal({ supabaseUrl: "http://127.0.0.1:54321", supabaseEnv: "", dpEnv: "" }), true);
});

Deno.test("QA-057: DP_ENV=local e SUPABASE_ENV=local são sinais positivos mesmo com URL de produção", () => {
  assertEquals(ehAmbienteLocal({ supabaseUrl: PROD_URL, supabaseEnv: "local", dpEnv: "" }), true);
  assertEquals(ehAmbienteLocal({ supabaseUrl: PROD_URL, supabaseEnv: "", dpEnv: "local" }), true);
});

Deno.test("QA-057: EXTRA_ALLOWED_ORIGINS só vale fora de produção", () => {
  assertEquals(origensExtrasPermitidas("production"), false);
  assertEquals(origensExtrasPermitidas(""), false);
  assertEquals(origensExtrasPermitidas("local"), true);
  assertEquals(origensExtrasPermitidas("staging"), true);
  assertEquals(origensExtrasPermitidas("test"), true);
});

Deno.test("parseJsonBody limita bytes UTF-8 mesmo sem Content-Length", async () => {
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: JSON.stringify({ texto: "á".repeat(140_000) }),
  });

  const { errorResponse } = await parseJsonBody(request);
  assertEquals(errorResponse?.status, 413);
});

Deno.test("parseJsonBody aceita JSON dentro do limite", async () => {
  const request = new Request("https://example.invalid", {
    method: "POST",
    body: JSON.stringify({ ok: true }),
  });

  const { body, errorResponse } = await parseJsonBody(request);
  assertEquals(errorResponse, undefined);
  assertEquals(body, { ok: true });
});

Deno.test("parseJsonBody devolve 413 sem deadlock quando Request.clone mantém o tee aberto", async () => {
  let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controllerRef = controller;
      controller.enqueue(new TextEncoder().encode('{"texto":"' + 'x'.repeat(512)));
      // Deliberadamente não fecha: reproduz upload/stream lento com clone não lido.
    },
  });
  const request = new Request("https://example.invalid", { method: "POST", body: stream });
  const unreadClone = request.clone();

  const result = await Promise.race([
    parseJsonBody(request, 64),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("parseJsonBody bloqueou ao cancelar stream tee'd")), 250)
    ),
  ]);

  assertEquals(result.errorResponse?.status, 413);
  controllerRef?.close();
  await unreadClone.body?.cancel();
});

Deno.test("validateRequest ecoa a origem permitida também no erro Zod", async () => {
  const allowedOrigin = "https://departamento-pessoal-v3.vercel.app";
  const request = new Request("https://example.invalid", {
    method: "POST",
    headers: { origin: allowedOrigin, "content-type": "application/json" },
    body: JSON.stringify({ quantidade: "inválida" }),
  });

  const { errorResponse } = await validateRequest(request, z.object({ quantidade: z.number() }));
  assertEquals(errorResponse?.status, 422);
  assertEquals(errorResponse?.headers.get("Access-Control-Allow-Origin"), allowedOrigin);
});
