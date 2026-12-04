/**
 * Neutraliza URLs absolutas numa mensagem de erro.
 *
 * Necessario porque erros de `fetch` carregam a URL alvo (incluindo
 * credenciais embutidas, como o token do webhook do Bitrix24) e esse texto
 * acaba em log e na resposta HTTP.
 *
 * Vive num modulo sem dependencias para poder ser importado por qualquer
 * funcao sem arrastar `outboundDelivery` (Resend/WhatsApp) junto.
 */
export function sanitizarErro(msg: string, maxLen = 300): string {
  return msg.replace(/https?:\/\/\S+/g, '[url]').slice(0, maxLen);
}
