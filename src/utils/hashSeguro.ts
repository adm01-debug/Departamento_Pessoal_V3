/**
 * Hash SHA-256 hex lowercase via WebCrypto (`crypto.subtle`).
 *
 * Substitui o `crypto-js` no caminho crítico da marcação de ponto: a lib tinha
 * ~230 KB no chunk de entrada só para produzir SHA-256. WebCrypto é nativo e
 * entrega exatamente o mesmo digest — `sha256Hex` reproduz byte a byte o valor
 * de `CryptoJS.SHA256(x).toString()` (hex minúsculo, 64 caracteres).
 *
 * `crypto.subtle` só existe em contexto seguro (https/localhost), que é o
 * único lugar onde o app roda; a marcação de ponto fora desses casos é tratada
 * como falha de ambiente pelo chamador.
 */

/** SHA-256(utf8(input)) → string hex lowercase (64 caracteres). */
export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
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
