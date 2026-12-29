/**
 * Contrato de entrada de TODAS as Edge Functions, exercitado no handler real.
 *
 * Para cada endpoint: o corpo válido passa pela validação e campo ausente, tipo
 * errado e valor vazio devolvem o mesmo 422
 * `{ error: { code: 'VALIDATION_ERROR', message, fields: [{ field, message }] } }`.
 */
import { assert, assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { montarArnes, ORIGEM, tokenDeTeste } from './arnes.ts';
import {
  AMBIENTE_DO_REGISTRO,
  assinarWebhook,
  type ContratoComSchema,
  CONTRATOS,
  TABELAS_DO_REGISTRO,
} from './registro.ts';
import { avaliarVersao } from '../../webhook/versionamento.ts';

const RAIZ = new URL('../../', import.meta.url);

type Corpo = Record<string, unknown>;

/** Usuário e IP novos a cada chamada: o freio de rajada é por usuário/IP. */
let chamadas = 0;
async function requisicao(contrato: ContratoComSchema, corpo: unknown, bruto?: string): Promise<Request> {
  chamadas++;
  const url = new URL('https://contrato-teste.supabase.co/functions/v1/x');
  const headers = new Headers({
    Origin: ORIGEM,
    Authorization: `Bearer ${tokenDeTeste(crypto.randomUUID())}`,
    Cookie: 'csrf_token=csrf-de-teste',
    'x-csrf-token': 'csrf-de-teste',
    'x-forwarded-for': `203.0.${Math.floor(chamadas / 250) % 250}.${(chamadas % 250) + 1}`,
  });
  const campos = Object.entries((corpo ?? {}) as Corpo).filter(([, v]) => v !== undefined);

  if (contrato.entrada === 'query') {
    for (const [k, v] of campos) url.searchParams.set(k, String(v));
    return new Request(url, { headers });
  }
  if (contrato.entrada === 'form') {
    const form = new FormData();
    for (const [k, v] of campos) form.set(k, v instanceof File ? v : String(v));
    return new Request(url, { method: 'POST', headers, body: form });
  }
  const texto = bruto ?? JSON.stringify(corpo);
  headers.set('Content-Type', 'application/json');
  for (const [k, v] of Object.entries((await contrato.cabecalhos?.(texto)) ?? {})) headers.set(k, v);
  return new Request(url, { method: 'POST', headers, body: texto });
}

function lerCampo(corpo: Corpo, caminho: string): unknown {
  // deno-lint-ignore no-explicit-any
  return caminho.split('.').reduce((o: any, k) => o[k], corpo);
}

function comCampo(corpo: Corpo, caminho: string, valor: unknown): Corpo {
  const [chave, ...resto] = caminho.split('.');
  // deno-lint-ignore no-explicit-any
  const copia: any = Array.isArray(corpo) ? [...corpo] : { ...corpo };
  if (resto.length) copia[chave] = comCampo(copia[chave], resto.join('.'), valor);
  else if (valor === undefined) delete copia[chave];
  else copia[chave] = valor;
  return copia;
}

/** Em formulário tudo é texto ou arquivo: o tipo errado possível é trocar um pelo outro. */
const tipoErrado = (v: unknown, entrada?: string) =>
  typeof v !== 'string' ? 'texto' : entrada === 'form' ? new File(['x'], 'x.pdf') : 123;
const vazio = (v: unknown) =>
  typeof v === 'string' ? '' : Array.isArray(v) ? [] : v instanceof File ? new File([], v.name) : null;

async function exigir422(res: Response, campo: string, caso: string) {
  const texto = await res.text();
  assertEquals(res.status, 422, `${caso}: esperado 422, veio ${res.status} ${texto.slice(0, 300)}`);
  assert(res.headers.get('content-type')?.includes('application/json'), `${caso}: resposta não é JSON`);
  const { error, ...resto } = JSON.parse(texto);
  assertEquals(resto, {}, `${caso}: só "error" na raiz`);
  assertEquals(Object.keys(error).sort(), ['code', 'fields', 'message'], `${caso}: formato do erro`);
  assertEquals(error.code, 'VALIDATION_ERROR', caso);
  assert(typeof error.message === 'string' && error.message.length > 0, `${caso}: message vazia`);
  assert(Array.isArray(error.fields) && error.fields.length > 0, `${caso}: fields vazio`);
  for (const f of error.fields) {
    assertEquals(Object.keys(f).sort(), ['field', 'message'], `${caso}: item de fields`);
    assert(f.field && f.message, `${caso}: item de fields vazio`);
  }
  const nomes = error.fields.map((f: { field: string }) => f.field);
  assert(nomes.includes(campo), `${caso}: esperado o campo "${campo}" em ${JSON.stringify(nomes)}`);
}

Deno.test('toda Edge Function tem contrato registrado', async () => {
  const pastas: string[] = [];
  for await (const item of Deno.readDir(RAIZ)) {
    if (item.isDirectory && !item.name.startsWith('_')) pastas.push(item.name);
  }
  assertEquals(Object.keys(CONTRATOS).sort(), pastas.sort());
});

Deno.test('função sem entrada não lê o corpo; contrato externo tem teste próprio', async () => {
  for (const [nome, contrato] of Object.entries(CONTRATOS)) {
    if (contrato.tipo === 'sem-entrada') {
      const fonte = await Deno.readTextFile(new URL(`${nome}/index.ts`, RAIZ));
      // Pegar só o errorResponse não usa o conteúdo do corpo.
      const semDescarte = fonte.replace(/const \{ errorResponse \} = await parseJsonBody\(req\);/, '').replace(/^import .*$/gm, '');
      const leitura = /\breq(?:uest)?(?:\.clone\(\))?\.(?:json|text|formData|arrayBuffer|body)\b|parseJsonBody|validateRequest|searchParams/;
      assertEquals(leitura.exec(semDescarte)?.[0], undefined, `${nome} lê entrada: declare o schema no registro`);
    }
    if (contrato.tipo === 'externo') {
      assert((await Deno.stat(new URL(contrato.testes, RAIZ))).isFile, nome);
    }
  }
});

const arnes = montarArnes(TABELAS_DO_REGISTRO, AMBIENTE_DO_REGISTRO);
globalThis.addEventListener('unload', () => arnes.restaurar());

const semSanitizer = { sanitizeOps: false, sanitizeResources: false };

for (const [nome, contrato] of Object.entries(CONTRATOS)) {
  if (contrato.tipo !== 'schema') continue;

  Deno.test({
    name: `contrato ${nome}`,
    ...semSanitizer,
    fn: async (t) => {
      const handler = await arnes.carregar(nome);
      const recusa = (caso: string, corpo: unknown, campo: string) =>
        t.step({
          name: caso,
          ...semSanitizer,
          fn: async () => await exigir422(await handler(await requisicao(contrato, corpo)), campo, `${nome}, ${caso}`),
        });

      for (const campo of contrato.obrigatorios) {
        const valor = lerCampo(contrato.valido, campo);
        await recusa(`${campo} ausente`, comCampo(contrato.valido, campo, undefined), campo);
        await recusa(`${campo} com tipo errado`, comCampo(contrato.valido, campo, tipoErrado(valor, contrato.entrada)), campo);
        await recusa(`${campo} vazio`, comCampo(contrato.valido, campo, vazio(valor)), campo);
      }
      for (const [caso, corpo, campo] of contrato.invalidos ?? []) await recusa(caso, corpo, campo);

      if (!contrato.entrada || contrato.entrada === 'json') {
        await t.step({
          name: 'JSON malformado é 400 INVALID_JSON',
          ...semSanitizer,
          fn: async () => {
            const res = await handler(await requisicao(contrato, null, '{"a":'));
            const corpo = await res.json();
            assertEquals([res.status, corpo.error?.code ?? corpo.code], [400, 'INVALID_JSON'], nome);
          },
        });
      }

      await t.step({
        name: 'corpo válido passa pela validação',
        ...semSanitizer,
        fn: async () => {
          const res = await handler(await requisicao(contrato, contrato.valido));
          const texto = await res.text();
          assert(!/VALIDATION_ERROR|INVALID_JSON/.test(texto), `${nome}: ${res.status} ${texto.slice(0, 300)}`);
        },
      });
    },
  });
}

// ─── Versionamento do webhook ───────────────────────────────────────────────

const V1 = { event_id: 'evt-1', event: 'user.created', data: { id: '1' } };
const WEBHOOK = CONTRATOS.webhook as ContratoComSchema;

async function chamarWebhook(corpo: Corpo) {
  const handler = await arnes.carregar('webhook');
  const res = await handler(await requisicao(WEBHOOK, corpo));
  return { res, corpo: await res.json() };
}

Deno.test({
  name: 'webhook v1: payload antigo, sem version, continua aceito com a mesma resposta',
  ...semSanitizer,
  fn: async () => {
    const { res, corpo } = await chamarWebhook(V1);
    assertEquals(res.status, 202);
    assertEquals(corpo.version, 'v1');
    assertEquals(Object.keys(corpo).sort(), ['aviso', 'data', 'event_id', 'processed', 'status', 'success', 'version']);
    assert(res.headers.get('Deprecation')?.startsWith('@'), 'v1 precisa avisar a descontinuação');
    assertEquals(res.headers.get('Sunset'), 'Tue, 01 Jan 2999 00:00:00 GMT');

    const explicito = await chamarWebhook({ ...V1, version: 'v1' });
    assertEquals(explicito.corpo, corpo);
  },
});

Deno.test({
  name: 'webhook v2: aceito com timestamp e sem aviso de descontinuação',
  ...semSanitizer,
  fn: async () => {
    const { res, corpo } = await chamarWebhook({ ...V1, version: 'v2', timestamp: '2026-05-04T08:00:00Z' });
    assertEquals([res.status, corpo.version], [202, 'v2']);
    assertEquals(res.headers.get('Deprecation'), null);
  },
});

Deno.test({
  name: 'webhook v1 com encerramento marcado: aceita até a data, 410 depois; v2 não é afetada',
  ...semSanitizer,
  fn: async () => {
    try {
      const antes = await chamarWebhook(V1);
      assertEquals(antes.res.status, 202);
      assertEquals(antes.res.headers.get('Sunset'), 'Tue, 01 Jan 2999 00:00:00 GMT');

      Deno.env.set('WEBHOOK_V1_SUNSET', '2020-01-01');
      const depois = await chamarWebhook(V1);
      assertEquals([depois.res.status, depois.corpo.error.code], [410, 'VERSION_SUNSET']);
      const v2 = await chamarWebhook({ ...V1, version: 'v2', timestamp: '2026-05-04T08:00:00Z' });
      assertEquals(v2.res.status, 202);
    } finally {
      Deno.env.set('WEBHOOK_V1_SUNSET', AMBIENTE_DO_REGISTRO.WEBHOOK_V1_SUNSET);
    }
  },
});

Deno.test('webhook v1: vale até o fim de 31/03/2027 em Brasília, mesmo com a variável ilegível', () => {
  const ultimoInstante = Date.parse('2027-03-31T23:59:59-03:00');
  for (const sunset of [undefined, '', 'amanhã']) {
    const antes = avaliarVersao('v1', sunset, ultimoInstante);
    assertEquals([antes.encerrada, antes.headers.Sunset], [false, 'Thu, 01 Apr 2027 03:00:00 GMT']);
    assertEquals(avaliarVersao('v1', sunset, ultimoInstante + 1000).encerrada, true);
  }
});

Deno.test('webhook: assinatura é conferida antes do contrato', async () => {
  const handler = await arnes.carregar('webhook');
  const semAssinatura: ContratoComSchema = {
    ...WEBHOOK,
    cabecalhos: async () => ({ ...(await assinarWebhook('outro corpo')) }),
  };
  const res = await handler(await requisicao(semAssinatura, {}));
  assertEquals([res.status, (await res.json()).error.code], [401, 'INVALID_SIGNATURE']);
});
