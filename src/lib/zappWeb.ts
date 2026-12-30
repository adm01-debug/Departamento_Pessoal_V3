/**
 * Links para o Zapp Web V2, o sistema de atendimento do ecossistema.
 *
 * O envio automático da admissão sai pelo canal próprio do DP
 * (`whatsappService`, tabela `whatsapp_config`). Quando esse envio falha, o
 * código caía em `https://wa.me/...`, que abre o WhatsApp pessoal de quem
 * estava na tela: o link e o código de acesso do candidato saíam do celular de
 * um analista, sem registro nenhum. Agora o plano B abre a conversa no Zapp, no
 * número da empresa, com a mensagem já no input.
 *
 * Rota do Zapp: `?view=inbox&telefone=<numero>&texto=<mensagem>`
 * (Zapp_Web_V2, src/hooks/system/useDeepLinkTelefone.ts).
 */

/**
 * Endereço do Zapp em produção. `zapp-web-v2.vercel.app` responde 503
 * `DEPLOYMENT_PAUSED`: o domínio vivo é `app.zappweb.app.br`, que serve o
 * receptor do deep link (`assets/Index-*.js`, com `get('telefone')`).
 * `VITE_ZAPP_URL` sobrepõe.
 */
const ZAPP_URL_PADRAO = 'https://app.zappweb.app.br';

/** Teto do texto na URL; o Zapp também corta em 2000. */
const TEXTO_MAX = 2000;

export const zappBaseUrl = (): string => {
  const configurado = String(import.meta.env?.VITE_ZAPP_URL ?? '').trim();
  return (configurado || ZAPP_URL_PADRAO).replace(/\/+$/, '');
};

/**
 * Chave de telefone que o Zapp usa (`55` + DDD + número, só dígitos), ou `null`
 * quando o cadastro não traz um telefone brasileiro completo.
 */
export const normalizarTelefoneZapp = (bruto: string | null | undefined): string | null => {
  const digitos = String(bruto ?? '').replace(/\D/g, '');
  if (digitos.length < 10) return null;
  const nacional =
    digitos.startsWith('55') && (digitos.length === 12 || digitos.length === 13) ? digitos.slice(2) : digitos;
  if (nacional.length < 10 || nacional.length > 11) return null;
  return `55${nacional}`;
};

/**
 * URL que abre no Zapp a conversa do telefone, com a mensagem já no input, ou
 * `null` quando o telefone não serve.
 */
export const buildZappConversaUrl = (
  telefone: string | null | undefined,
  opcoes: { texto?: string | null; ref?: string | null } = {}
): string | null => {
  const numero = normalizarTelefoneZapp(telefone);
  if (!numero) return null;
  const params = new URLSearchParams({ view: 'inbox', telefone: numero, origem: 'dp' });
  if (opcoes.ref) params.set('ref', opcoes.ref);
  const texto = (opcoes.texto ?? '').trim();
  if (texto) params.set('texto', texto.slice(0, TEXTO_MAX));
  return `${zappBaseUrl()}/?${params.toString()}`;
};
