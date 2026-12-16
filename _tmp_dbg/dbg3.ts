import { entregarWhatsappGrupo } from '../supabase/functions/_shared/canalWhatsapp.ts';
const comZapp = (c: string) => (c === 'ZAPP_MENSAGENS_URL' ? 'https://example.com/functions/v1/external-send-message' : 'segredo-1');
const adminFalso = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) };
let visto: any = null;
globalThis.fetch = (async (u: any, i?: any) => { visto = { url: String(u), hasInit: !!i, headers: i?.headers, body: i?.body }; return new Response(JSON.stringify({ ok: true, delivered: 1, results: [] }), { status: 200, headers: { 'content-type': 'application/json' } }); }) as any;
const a = await entregarWhatsappGrupo(adminFalso as any, { empresaId: 'e1', grupoKey: 'grupo-rh', mensagem: 'x', requestId: 'r1', env: comZapp });
console.log('RES', JSON.stringify(a));
console.log('FETCH', visto === null ? 'NAO CHAMADO' : JSON.stringify(visto).slice(0, 300));
