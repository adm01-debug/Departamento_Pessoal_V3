import { assertEquals, assert } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.112.4';
import { lerConfigCanal, zappConfigurado } from './canalWhatsapp.ts';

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
