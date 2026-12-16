import { entregarWhatsappGrupo, entregarWhatsappColaborador } from '../supabase/functions/_shared/canalWhatsapp.ts';
const comZapp = (c: string) => (c === 'ZAPP_MENSAGENS_URL' ? 'https://example.com/functions/v1/external-send-message' : 'segredo-1');
globalThis.fetch = (async () => new Response(JSON.stringify({ ok: true, delivered: 1, results: [{ ref: 'grupo-rh', status: 'sent', message_id: 'm-1' }] }), { status: 200, headers: { 'content-type': 'application/json' } })) as any;
const a = await entregarWhatsappGrupo({} as any, { empresaId: 'e1', grupoKey: 'grupo-rh', mensagem: 'Holerite disponivel', requestId: 'rid-grupo-1', env: comZapp });
console.log('A', JSON.stringify(a));
const b = await entregarWhatsappColaborador({} as any, { empresaId: 'e1', colaboradorId: 'c-1', mensagem: 'oi', env: comZapp });
console.log('B', JSON.stringify(b));
