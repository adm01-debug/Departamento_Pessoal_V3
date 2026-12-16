import { entregarWhatsappGrupo } from '../supabase/functions/_shared/canalWhatsapp.ts';
const comZapp = (c: string) => (c === 'ZAPP_MENSAGENS_URL' ? 'https://example.com/functions/v1/external-send-message' : 'segredo-1');
globalThis.fetch = (async () => new Response(JSON.stringify({ ok: true, delivered: 1, results: [{ ref: 'grupo-rh', status: 'sent', message_id: 'm-1' }] }), { status: 200 })) as any;
const r = await entregarWhatsappGrupo({} as any, { empresaId: 'e1', grupoKey: 'grupo-rh', mensagem: 'oi', env: comZapp });
console.log(JSON.stringify(r));
