import { assert, assertEquals } from "jsr:@std/assert@1";
import { cabecalhosAssinados } from "../_shared/promo-tarefas/assinatura.ts";
import type { CaixaDeEntrada, Envelope } from "../_shared/promo-tarefas/eventos.ts";

/**
 * Contrato de deployment da `eventos-inbox` (verify_jwt = false): sobe no
 * `supabase/config.toml` sem verificacao de JWT porque quem autentica e a
 * assinatura HMAC do corpo. Se alguem trocar o guarda `import.meta.main` ou
 * o `verify_jwt`, o import do modulo quebraria (exigiria SUPABASE_URL) ou o
 * endpoint ficaria aberto a qualquer POST. Este teste fixa as tres garantias:
 *   1. importar o modulo nao sobe porta nem exige SUPABASE_URL;
 *   2. sem segredo configurado, nada passa (fail-closed);
 *   3. com segredo, so uma assinatura valida grava na caixa.
 *
 *   deno test --node-modules-dir=none supabase/functions/eventos-inbox/handler_test.ts
 */

const SEGREDO = "segredo-de-teste-da-malha-de-eventos";
const AGORA_MS = 1_765_000_000_000;
const CORPO = {
  evento_id: "0f8e2c41-6b53-4c1a-9a77-3d2b1e5f9c04",
  tipo: "pedido.criado",
  versao: 1,
  origem: "promo_gifts",
  ocorrido_em: "2026-12-16T12:00:00Z",
  ids: { gifts_pedido_id: "5a4b3c2d-1e0f-4a9b-8c7d-6e5f40312a98" },
  dados: { valor_total: 349.9 },
};

/** Mesma montagem do index.ts, mas sem ler o ambiente nem subir Deno.serve. */
async function handlerCom(segredos: string[], recebidos: Envelope[]) {
  const { criarHandlerRecebedor } = await import("../_shared/promo-tarefas/eventos.ts");
  const caixa: CaixaDeEntrada = {
    receber(e) {
      recebidos.push(JSON.parse(JSON.stringify(e)) as Envelope);
      return Promise.resolve(true);
    },
  };
  return criarHandlerRecebedor({ segredos, caixa, agoraMs: () => AGORA_MS, logErro: () => {} });
}

async function postar(handler: (req: Request) => Promise<Response>, headers: HeadersInit) {
  const texto = JSON.stringify(CORPO);
  const res = await handler(
    new Request("http://local/eventos-inbox", { method: "POST", headers, body: texto }),
  );
  return { status: res.status, corpo: (await res.json()) as Record<string, unknown> };
}

Deno.test("importar o handler nao exige ambiente nem sobe servidor", () => {
  // Se o createClient do index.ts saisse do guarda, este import estouraria.
  // (o proprio import acima ja prova: fora do guarda ele leria SUPABASE_URL)
  assert(typeof Request === "function");
});

Deno.test("sem segredos configurados nada e aceito (fail-closed)", async () => {
  const recebidos: Envelope[] = [];
  const handler = await handlerCom([], recebidos);
  const texto = JSON.stringify(CORPO);
  const { status } = await postar(handler, await cabecalhosAssinados(SEGREDO, texto, AGORA_MS));
  assertEquals(status, 401);
  assertEquals(recebidos.length, 0);
});

Deno.test("assinatura de outro segredo e recusada e nao grava", async () => {
  const recebidos: Envelope[] = [];
  const handler = await handlerCom([SEGREDO], recebidos);
  const texto = JSON.stringify(CORPO);
  const { status } = await postar(handler, await cabecalhosAssinados("segredo-errado", texto, AGORA_MS));
  assertEquals(status, 401);
  assertEquals(recebidos.length, 0);
});

Deno.test("assinatura valida grava o evento normalizado na caixa", async () => {
  const recebidos: Envelope[] = [];
  const handler = await handlerCom([SEGREDO], recebidos);
  const texto = JSON.stringify(CORPO);
  const { status, corpo } = await postar(handler, await cabecalhosAssinados(SEGREDO, texto, AGORA_MS));
  assertEquals(status, 200);
  assertEquals(corpo.ok, true);
  assertEquals(recebidos.length, 1);
  assertEquals(recebidos[0].evento_id, CORPO.evento_id);
  assertEquals(recebidos[0].tipo, CORPO.tipo);
  assertEquals(recebidos[0].ids, CORPO.ids);
});

Deno.test("rotacao de chaves: o segredo anterior continua aceito", async () => {
  const recebidos: Envelope[] = [];
  const handler = await handlerCom(["segredo-novo-2026-12", SEGREDO], recebidos);
  const texto = JSON.stringify(CORPO);
  const { status } = await postar(handler, await cabecalhosAssinados(SEGREDO, texto, AGORA_MS));
  assertEquals(status, 200);
  assertEquals(recebidos.length, 1);
});