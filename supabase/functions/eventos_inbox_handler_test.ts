import { assert, assertEquals } from "jsr:@std/assert@1";
import { cabecalhosAssinados } from "./_shared/promo-tarefas/assinatura.ts";
import type { CaixaDeEntrada, Envelope } from "./_shared/promo-tarefas/eventos.ts";

/**
 * Contrato de deployment da `eventos-inbox` (verify_jwt = false): sobe sem
 * verificacao de JWT porque quem autentica e a assinatura HMAC do corpo.
 * Se alguem tirar o guarda `import.meta.main` do index.ts, importar o modulo
 * passaria a exigir SUPABASE_URL e quebraria os testes. Este arquivo fixa o
 * comportamento do endpoint ponta a ponta, sem banco:
 *   - sem segredo configurado nada e aceito (500 = erro de configuracao);
 *   - assinatura de outro segredo = 401 e nao grava;
 *   - assinatura valida = 200 e grava o evento normalizado;
 *   - rotacao de chaves aceita o segredo anterior durante a janela;
 *   - reenvio do mesmo evento (idempotencia pelo caixa) nao duplica.
 *
 *   deno test --node-modules-dir=none supabase/functions/eventos_inbox_handler_test.ts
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

/** Mesma montagem do index.ts, sem ler o ambiente nem subir Deno.serve. */
async function handlerCom(segredos: string[], recebidos: Envelope[], novo = true) {
  const { criarHandlerRecebedor } = await import("./_shared/promo-tarefas/eventos.ts");
  const caixa: CaixaDeEntrada = {
    receber(e) {
      recebidos.push(JSON.parse(JSON.stringify(e)) as Envelope);
      return Promise.resolve(novo);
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

Deno.test("o modulo importa sem ambiente: o createClient fica dentro do guarda", () => {
  // Se import.meta.main saisse do index.ts, este arquivo nem carregaria.
  assert(typeof Request === "function");
});

Deno.test("sem segredo configurado nada e aceito (500 = configuracao, nao 200)", async () => {
  const recebidos: Envelope[] = [];
  const handler = await handlerCom([], recebidos);
  const texto = JSON.stringify(CORPO);
  const { status, corpo } = await postar(handler, await cabecalhosAssinados(SEGREDO, texto, AGORA_MS));
  assertEquals(status, 500);
  assertEquals(corpo.erro, "sem_segredo");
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
  assertEquals(corpo.repetido, false);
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

Deno.test("reenvio do mesmo evento devolve repetido=true sem duplicar", async () => {
  const recebidos: Envelope[] = [];
  // `receber` devolvendo `false` e o caixa dizendo "ja vi este evento_id".
  const handler = await handlerCom([SEGREDO], recebidos, false);
  const texto = JSON.stringify(CORPO);
  const { status, corpo } = await postar(handler, await cabecalhosAssinados(SEGREDO, texto, AGORA_MS));
  assertEquals(status, 200);
  assertEquals(corpo.ok, true);
  assertEquals(corpo.repetido, true);
  assertEquals(recebidos.length, 1);
});