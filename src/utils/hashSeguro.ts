/**
 * Hash SHA-256 hex lowercase via WebCrypto (`crypto.subtle`).
 *
 * Substitui o `crypto-js` no caminho crítico da marcação de ponto: a lib tinha
 * ~230 KB no chunk de entrada só para produzir SHA-256. WebCrypto é nativo e
 * entrega exatamente o mesmo digest — `sha256Hex` reproduz byte a byte o valor
 * de `CryptoJS.SHA256(x).toString()` (hex minúsculo, 64 caracteres).
 *
 * Item outros-0434: `crypto.subtle` só existe em contexto seguro
 * (https/localhost). Em http, WebView antiga ou navegador sem WebCrypto ele vem
 * `undefined` e o erro era `TypeError: Cannot read properties of undefined
 * (reading 'digest')` — sem dizer qual operação falhou nem o que fazer. O hash
 * protege assinatura de cálculo, ponto e anexos, então ele NÃO pode cair para
 * um digest fraco em silêncio: falha alto, com mensagem acionável.
 */

/** SHA-256(utf8(input)) → string hex lowercase (64 caracteres). */
export async function sha256Hex(input: string): Promise<string> {
  return sha256HexDeBytes(new TextEncoder().encode(input));
}

/** SHA-256(bytes) → string hex lowercase (64 caracteres). */
export async function sha256HexDeBytes(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>): Promise<string> {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi?.subtle) {
    throw new Error(
      'Não foi possível calcular a assinatura digital: este navegador não expõe a WebCrypto. Acesse o sistema por https (ou localhost) num navegador atualizado.'
    );
  }
  try {
    const digest = await cryptoApi.subtle.digest('SHA-256', bytes as BufferSource);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch (error) {
    const detalhe = error instanceof Error ? error.message : String(error);
    throw new Error(`Não foi possível calcular a assinatura digital (SHA-256): ${detalhe}`, { cause: error });
  }
}

/** Bytes a partir de um base64 padrão (atob é mais rápido que o Decoder do JS). */
export function base64EmBytes(texto: string): Uint8Array {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Base64 padrão a partir de bytes. */
export function bytesEmBase64(bytes: Uint8Array): string {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 1) binario += String.fromCharCode(bytes[i]);
  return btoa(binario);
}
