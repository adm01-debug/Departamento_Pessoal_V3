// Contrato do recebedor da malha no DP (eventos-inbox): autenticacao pela
// assinatura HMAC, fail-closed sem segredo e idempotencia pelo caixa.
// Sem isso a ponta que recebe evento de outro sistema pode nascer aberta.
// Morava em eventos-inbox/index_test.ts; saiu de lá porque a pasta passou a ser
// cópia do kit (vendor-sync 0.15.5, travada por .promo-tarefas.lock).
import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { cabecalhosAssinados } from './promo-tarefas/assinatura.ts';
import { criarHandlerRecebedor, type Envelope } from './promo-tarefas/eventos.ts';

const AGORA_MS = Date.UTC(2026, 11, 12, 5, 0, 0);
const SEGREDO = 'segredo-de-teste';

const envelope: Envelope = {
  evento_id: '11111111-2222-3333-4444-555555555555',
  tipo: 'pedido.criado',
  versao: 2,
  origem: 'champions',
  ocorrido_em: '2026-12-12T05:00:00Z',
  ids: { champions_pedido_id: 'P-1' },
  dados: { total: 10 },
};

function caixaDeTeste(novo: boolean) {
  const recebidos: Envelope[] = [];
  return {
    recebidos,
    caixa: {
      receber(e: Envelope) {
        recebidos.push(e);
        return Promise.resolve(novo);
      },
    },
  };
}

async function postAssinado(corpo: string, segredo = SEGREDO) {
  return new Request('https://edge.local/eventos-inbox', {
    method: 'POST',
    headers: await cabecalhosAssinados(segredo, corpo, AGORA_MS),
    body: corpo,
  });
}

Deno.test('index.ts usa o segredo certo e o recebedor do kit', async () => {
  const fonte = await Deno.readTextFile(new URL('../eventos-inbox/index.ts', import.meta.url));
  assertEquals(fonte.includes('PROMO_EVENTOS_WEBHOOK_SECRETS'), true);
  assertEquals(fonte.includes('criarHandlerRecebedor'), true);
});

Deno.test('sem segredo configurado a funcao e fail-closed (500) e nao grava', async () => {
  const { caixa, recebidos } = caixaDeTeste(true);
  const handler = criarHandlerRecebedor({ segredos: [], caixa, agoraMs: () => AGORA_MS });
  const resposta = await handler(await postAssinado(JSON.stringify(envelope)));
  assertEquals(resposta.status, 500);
  assertEquals((await resposta.json()).erro, 'sem_segredo');
  assertEquals(recebidos.length, 0);
});

Deno.test('assinatura invalida responde 401 e nao grava', async () => {
  const { caixa, recebidos } = caixaDeTeste(true);
  const handler = criarHandlerRecebedor({ segredos: [SEGREDO], caixa, agoraMs: () => AGORA_MS });
  const resposta = await handler(await postAssinado(JSON.stringify(envelope), 'outro-segredo'));
  assertEquals(resposta.status, 401);
  assertEquals((await resposta.json()).erro, 'assinatura_invalida');
  assertEquals(recebidos.length, 0);
});

Deno.test('evento assinado entra e devolve repetido=false', async () => {
  const { caixa, recebidos } = caixaDeTeste(true);
  const handler = criarHandlerRecebedor({ segredos: [SEGREDO], caixa, agoraMs: () => AGORA_MS });
  const resposta = await handler(await postAssinado(JSON.stringify(envelope)));
  assertEquals(resposta.status, 200);
  assertEquals(await resposta.json(), { ok: true, repetido: false });
  assertEquals(recebidos.length, 1);
  assertEquals(recebidos[0].evento_id, envelope.evento_id);
});

Deno.test('reenvio do mesmo evento devolve repetido=true sem duplicar', async () => {
  const { caixa, recebidos } = caixaDeTeste(false);
  const handler = criarHandlerRecebedor({ segredos: [SEGREDO], caixa, agoraMs: () => AGORA_MS });
  const resposta = await handler(await postAssinado(JSON.stringify(envelope)));
  assertEquals(resposta.status, 200);
  assertEquals(await resposta.json(), { ok: true, repetido: true });
  assertEquals(recebidos.length, 1);
});