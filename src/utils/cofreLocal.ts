/**
 * Criptografia AES da fila local de ponto, sem `crypto-js`.
 *
 * O formato é byte a byte o mesmo do `CryptoJS.AES.encrypt(texto, senha)`, então
 * filas já gravadas no navegador continuam legíveis e nada precisa ser migrado:
 * `OpenSSL` + `Salted__` + 8 bytes de sal + corpo `AES-256-CBC`.
 *
 * A chave sai de EVP_BytesToKey (MD5 com sal, compatível com OpenSSL) e o IV vem
 * do mesmo KDF (bloco D2). A conferência está em `src/utils/__tests__/cofreLocal.test.ts`,
 * que abre um blob gerado pelo `crypto-js`.
 */
import { base64EmBytes, bytesEmBase64, sha256Hex } from './hashSeguro';

const MARCA: Uint8Array = new Uint8Array([0x53, 0x61, 0x6c, 0x74, 0x65, 0x64, 0x5f, 0x5f]);
const BLOCO = 16;

/** Hash MD5 da chave + sal (o KDF que o OpenSSL e o `crypto-js` usam por padrão). */
async function md5(dados: Uint8Array): Promise<Uint8Array> {
  // `crypto.subtle` não expõe MD5; o navegador só precisa rodar o KDF uma vez por operação.
  const mod = await import('./md5Legado');
  return mod.md5(dados);
}

/** EVP_BytesToKey(chave de 32 bytes, IV de 16 bytes) — o mesmo do `CryptoJS.AES.encrypt`. */
async function derivarMaterial(senha: string, sal: Uint8Array): Promise<{ chave: Uint8Array; iv: Uint8Array }> {
  const prefixo = new TextEncoder().encode(senha);
  const alvo = 48;
  const saida = new Uint8Array(alvo);
  let anterior: Uint8Array | null = null;
  let preenchido = 0;
  while (preenchido < alvo) {
    const entrada = new Uint8Array((anterior?.length ?? 0) + prefixo.length + sal.length);
    let pos = 0;
    if (anterior) {
      entrada.set(anterior, pos);
      pos += anterior.length;
    }
    entrada.set(prefixo, pos);
    pos += prefixo.length;
    entrada.set(sal, pos);
    anterior = await md5(entrada);
    saida.set(anterior, preenchido);
    preenchido += anterior.length;
  }
  return { chave: saida.slice(0, 32), iv: saida.slice(32, alvo) };
}

function base64ParaBytes(texto: string): Uint8Array {
  return base64EmBytes(texto);
}

/** Cifra com o mesmo envelope do `CryptoJS.AES.encrypt(texto, senha).toString()`. */
export async function cifrarCompativel(texto: string, senha: string): Promise<string> {
  const sal = crypto.getRandomValues(new Uint8Array(8));
  const { chave, iv } = await derivarMaterial(senha, sal);
  const chaveCrypto = await crypto.subtle.importKey(
    'raw',
    chave as unknown as BufferSource,
    { name: 'AES-CBC' },
    false,
    ['encrypt']
  );
  const corpo = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: 'AES-CBC', iv: iv as unknown as BufferSource },
      chaveCrypto,
      new TextEncoder().encode(texto) as unknown as BufferSource
    )
  );
  const saida = new Uint8Array(MARCA.length + sal.length + corpo.length);
  saida.set(MARCA, 0);
  saida.set(sal, MARCA.length);
  saida.set(corpo, MARCA.length + sal.length);
  return bytesEmBase64(saida);
}

/** Abre o envelope acima. Lança quando a senha não é a certa (padding inválido). */
export async function decifrarCompativel(blob: string, senha: string): Promise<string> {
  const dados = base64ParaBytes(blob);
  if (dados.length <= MARCA.length + 8 || !MARCA.every((byte, indice) => dados[indice] === byte)) {
    throw new Error('envelope AES desconhecido');
  }
  const sal = dados.slice(MARCA.length, MARCA.length + 8);
  const corpo = dados.slice(MARCA.length + 8);
  const { chave, iv } = await derivarMaterial(senha, sal);
  const chaveCrypto = await crypto.subtle.importKey(
    'raw',
    chave as unknown as BufferSource,
    { name: 'AES-CBC' },
    false,
    ['decrypt']
  );
  const aberto = await crypto.subtle.decrypt(
    { name: 'AES-CBC', iv: iv as unknown as BufferSource },
    chaveCrypto,
    corpo as unknown as BufferSource
  );
  return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(aberto));
}

/** Tamanho em bytes do corpo útil de um bloco (útil para o limite do `BLOCO`). */
export const TAMANHO_DO_BLOCO = BLOCO;

/** Reexportado para quem só precisa do digest usado na chave da fila. */
export { sha256Hex };
