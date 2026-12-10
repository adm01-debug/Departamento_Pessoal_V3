import { assertEquals } from 'https://deno.land/std@0.208.0/assert/mod.ts';
import { cabecalhosAssinados } from '../_shared/promo-tarefas/assinatura.ts';
import { chamadaDoPedido, criarHandler, lerPedido, type ClienteRpc } from './logica.ts';

const SEGREDO = 'segredo-do-sistema-consumidor-de-teste';
const AGORA = Date.UTC(2026, 11, 6, 20, 0, 0);
const COLAB = '11111111-1111-4111-8111-111111111111';

function clienteFalso(data: unknown, error: unknown = null) {
  const chamadas: Array<{ fn: string; args: Record<string, unknown> }> = [];
  const cliente: ClienteRpc = {
    rpc(fn, args) {
      chamadas.push({ fn, args });
      return Promise.resolve({ data, error });
    },
  };
  return { cliente, chamadas };
}

async function post(handler: (r: Request) => Promise<Response>, corpo: unknown, opts: { segredo?: string; agoraMs?: number } = {}) {
  const texto = JSON.stringify(corpo);
  const headers = await cabecalhosAssinados(opts.segredo ?? SEGREDO, texto, opts.agoraMs ?? AGORA);
  return handler(new Request('http://local/colaboradores-api', { method: 'POST', headers, body: texto }));
}

Deno.test('sem segredo configurado recusa tudo (falha fechada)', async () => {
  const { cliente, chamadas } = clienteFalso([]);
  const h = criarHandler({ segredos: [], cliente, agoraMs: () => AGORA });
  const r = await post(h, { acao: 'colaboradores' });
  assertEquals(r.status, 500);
  assertEquals(chamadas.length, 0);
});

Deno.test('assinatura errada, sem assinatura ou fora da janela = 401, sem ler o banco', async () => {
  const { cliente, chamadas } = clienteFalso([]);
  const h = criarHandler({ segredos: [SEGREDO], cliente, agoraMs: () => AGORA });
  assertEquals((await post(h, { acao: 'colaboradores' }, { segredo: 'outro' })).status, 401);
  assertEquals((await post(h, { acao: 'colaboradores' }, { agoraMs: AGORA - 10 * 60_000 })).status, 401);
  const semAssinatura = await h(new Request('http://local', { method: 'POST', body: '{"acao":"cargos"}' }));
  assertEquals(semAssinatura.status, 401);
  assertEquals(chamadas.length, 0);
});

Deno.test('GET recusado', async () => {
  const { cliente } = clienteFalso([]);
  const h = criarHandler({ segredos: [SEGREDO], cliente });
  assertEquals((await h(new Request('http://local'))).status, 405);
});

Deno.test('rotação: qualquer segredo da lista vale', async () => {
  const { cliente } = clienteFalso([]);
  const h = criarHandler({ segredos: ['novo-segredo-rotacionado-123456', SEGREDO], cliente, agoraMs: () => AGORA });
  assertEquals((await post(h, { acao: 'cargos' })).status, 200);
});

Deno.test('contrato estrito', () => {
  assertEquals(lerPedido({ acao: 'salarios' }), { erro: 'acao_invalida' });
  assertEquals(lerPedido({ acao: 'colaboradores', cpf: '1' }), { erro: 'campo_desconhecido:cpf' });
  assertEquals(lerPedido({ acao: 'cargos', limite: 10 }), { erro: 'campo_desconhecido:limite' });
  assertEquals(lerPedido({ acao: 'colaboradores', empresa_id: 'x' }), { erro: 'empresa_id_invalido' });
  assertEquals(lerPedido({ acao: 'colaboradores', limite: 501 }), { erro: 'limite_invalido' });
  assertEquals(lerPedido({ acao: 'colaboradores', limite: 0 }), { erro: 'limite_invalido' });
  assertEquals(lerPedido({ acao: 'colaboradores', desde: 'ontem' }), { erro: 'desde_invalido' });
  assertEquals(lerPedido({ acao: 'colaboradores', apos_id: COLAB }), { erro: 'apos_id_sem_desde' });
  assertEquals(lerPedido({ acao: 'colaboradores', ids: [] }), { erro: 'ids_invalidos' });
  assertEquals(lerPedido({ acao: 'colaboradores', ids: ['nao-uuid'] }), { erro: 'ids_invalidos' });
  assertEquals(lerPedido({ acao: 'colaboradores', apenas_ativos: 'sim' }), { erro: 'apenas_ativos_invalido' });
});

Deno.test('cada ação chama só a função de leitura dela', () => {
  const p = lerPedido({ acao: 'colaboradores', desde: '2026-12-06T00:00:00Z', apos_id: COLAB, limite: 2, apenas_ativos: true });
  if ('erro' in p) throw new Error(p.erro);
  assertEquals(chamadaDoPedido(p.pedido), {
    fn: 'colaboradores_leitura',
    args: { p_empresa_id: null, p_desde: '2026-12-06T00:00:00Z', p_apos_id: COLAB, p_limite: 2, p_ids: null, p_apenas_ativos: true },
  });
  const d = lerPedido({ acao: 'departamentos' });
  if ('erro' in d) throw new Error(d.erro);
  assertEquals(chamadaDoPedido(d.pedido), { fn: 'departamentos_leitura', args: { p_empresa_id: null } });
});

Deno.test('página cheia devolve o cursor da próxima; página incompleta, não', async () => {
  const itens = [
    { colaborador_id: COLAB, atualizado_em: '2026-12-06T10:00:00+00:00' },
    { colaborador_id: '22222222-2222-4222-8222-222222222222', atualizado_em: '2026-12-06T11:00:00+00:00' },
  ];
  const { cliente } = clienteFalso(itens);
  const h = criarHandler({ segredos: [SEGREDO], cliente, agoraMs: () => AGORA });
  const cheia = await (await post(h, { acao: 'colaboradores', limite: 2 })).json();
  assertEquals(cheia.proxima, { desde: '2026-12-06T11:00:00+00:00', apos_id: '22222222-2222-4222-8222-222222222222' });
  const parcial = await (await post(h, { acao: 'colaboradores', limite: 3 })).json();
  assertEquals(parcial.proxima, undefined);
  assertEquals(parcial.itens.length, 2);
});

Deno.test('erro do banco vira 500 genérico, sem detalhe para fora', async () => {
  const { cliente } = clienteFalso(null, { message: 'permission denied for function colaboradores_leitura' });
  const h = criarHandler({ segredos: [SEGREDO], cliente, agoraMs: () => AGORA, logErro: () => {} });
  const r = await post(h, { acao: 'colaboradores' });
  assertEquals(r.status, 500);
  assertEquals(await r.json(), { erro: 'falha_na_leitura' });
});
