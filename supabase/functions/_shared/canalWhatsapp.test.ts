import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { entregarWhatsappColaborador, entregarWhatsappGrupo, lerConfigCanal, zappConfigurado } from './canalWhatsapp.ts';

const adminFalso = (linha: Record<string, unknown> | null) =>
  ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: linha, error: null }),
        }),
      }),
    }),
  }) as unknown as SupabaseClient;

Deno.test('sem config no banco o canal e auto e o pessoal fica permitido (padrao do banco)', async () => {
  const cfg = await lerConfigCanal(adminFalso(null), 'e1');
  assertEquals(cfg, { canal: 'auto', permitirWhatsappPessoal: true });
});

Deno.test('canal desconhecido no banco cai em auto em vez de quebrar o envio', async () => {
  const cfg = await lerConfigCanal(adminFalso({ canal_mensagem: 'bitrix24', permitir_whatsapp_pessoal: true }), 'e1');
  assertEquals(cfg.canal, 'auto');
});

Deno.test('zapp configurado so existe com URL e segredo juntos', () => {
  assert(!zappConfigurado(() => undefined));
  assert(!zappConfigurado((c) => (c === 'ZAPP_MENSAGENS_URL' ? 'https://x/y' : undefined)));
  assert(zappConfigurado((c) => (c === 'ZAPP_MENSAGENS_URL' ? 'https://x/y' : 's')));
});

const comZapp = (c: string) => (c === 'ZAPP_MENSAGENS_URL' ? 'https://example.com/functions/v1/external-send-message' : 'segredo-1');

Deno.test('mensagem de grupo sai pelo Zapp com audience group e a chave do time', async () => {
  const chamadas: Array<{ url: string; init: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    chamadas.push({ url: String(url), init: init ?? {} });
    return new Response(
      JSON.stringify({ ok: true, delivered: 1, results: [{ ref: 'grupo-rh', status: 'sent', message_id: 'm-1' }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }) as typeof fetch;
  try {
    const entrega = await entregarWhatsappGrupo(adminFalso(null), {
      empresaId: 'e1',
      grupoKey: 'grupo-rh',
      mensagem: 'Holerite disponível',
      requestId: 'rid-grupo-1',
      env: comZapp,
    });
    assertEquals(entrega.status, 'sent');
    assertEquals(entrega.canal, 'zapp');
    assertEquals(chamadas.length, 1);
    assertEquals(chamadas[0].url, 'https://example.com/functions/v1/external-send-message');
    const corpo = JSON.parse(String(chamadas[0].init.body));
    assertEquals(corpo.audience, 'group');
    assertEquals(corpo.group_keys, ['grupo-rh']);
    assertEquals(corpo.project, 'departamento_pessoal');
    assertEquals(corpo.request_id, 'rid-grupo-1');
    assertEquals(corpo.text, 'Holerite disponível');
    // safePost monta `Headers`, nao objeto plano.
    assertEquals(new Headers(chamadas[0].init.headers).get('x-cron-secret'), 'segredo-1');
  } finally {
    globalThis.fetch = original;
  }
});

Deno.test('grupo sem Zapp configurado falha fechado, sem cair no WhatsApp pessoal', async () => {
  const entrega = await entregarWhatsappGrupo(adminFalso(null), {
    empresaId: 'e1',
    grupoKey: 'grupo-rh',
    mensagem: 'oi',
    env: () => undefined,
  });
  assertEquals(entrega.status, 'failed');
  assertEquals(entrega.configured, false);
  assertEquals(entrega.canal, 'zapp');
});

Deno.test('contato do colaborador sai pelo Zapp com audience collaborator e telefone em 55', async () => {
  const chamadas: Array<{ url: string; init: RequestInit }> = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    chamadas.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify({ ok: true, delivered: 1, results: [{ ref: '+5511999998888', status: 'sent' }] }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    const entrega = await entregarWhatsappColaborador(adminFalso({ canal_mensagem: 'zapp', permitir_whatsapp_pessoal: false }), {
      empresaId: 'e1',
      telefone: '(11) 99999-8888',
      mensagem: 'Bem-vindo(a)',
      requestId: 'rid-colab-1',
      env: comZapp,
    });
    assertEquals(entrega.status, 'sent');
    assertEquals(entrega.canal, 'zapp');
    const corpo = JSON.parse(String(chamadas[0].init.body));
    assertEquals(corpo.audience, 'collaborator');
    assertEquals(corpo.recipients, [{ phone: '5511999998888' }]);
    assertEquals(corpo.request_id, 'rid-colab-1');
  } finally {
    globalThis.fetch = original;
  }
});
