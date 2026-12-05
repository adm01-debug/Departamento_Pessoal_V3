/**
 * MD5 para o KDF da fila local de ponto (EVP_BytesToKey, o mesmo do OpenSSL e do
 * `crypto-js`). Não é usado como prova de integridade — só para derivar chave e IV
 * do AES de um blob que já existe no navegador. Por isso um MD5 aqui é legado
 * aceitável: trocar o KDF exigiria regravar todas as filas em disco.
 *
 * Implementação compacta e determinística (RFC 1321), ~80 linhas no bundle final.
 */
const DESLOCAMENTOS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4,
  11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

const K = new Int32Array(64);
for (let i = 0; i < 64; i += 1) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;

function girar(valor: number, bits: number): number {
  return (valor << bits) | (valor >>> (32 - bits));
}

/** Digest MD5 do conteúdo, como 16 bytes. */
export function md5(dados: Uint8Array): Uint8Array {
  const comPadding = new Uint8Array(Math.ceil((dados.length + 9) / 64) * 64);
  comPadding.set(dados);
  comPadding[dados.length] = 0x80;
  const bits = dados.length * 8;
  const vista = new DataView(comPadding.buffer);
  vista.setUint32(comPadding.length - 8, bits >>> 0, true);
  vista.setUint32(comPadding.length - 4, Math.floor(bits / 4294967296), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89 | 0;
  let c0 = 0x98badcfe | 0;
  let d0 = 0x10325476;

  const M = new Int32Array(16);
  for (let bloco = 0; bloco < comPadding.length; bloco += 64) {
    for (let i = 0; i < 16; i += 1) M[i] = vista.getInt32(bloco + i * 4, true);
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i += 1) {
      let F: number;
      let g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + M[g]) | 0;
      A = D;
      D = C;
      C = B;
      B = (B + girar(F, DESLOCAMENTOS[i])) | 0;
    }
    a0 = (a0 + A) | 0;
    b0 = (b0 + B) | 0;
    c0 = (c0 + C) | 0;
    d0 = (d0 + D) | 0;
  }

  const saida = new Uint8Array(16);
  const visao = new DataView(saida.buffer);
  visao.setInt32(0, a0, true);
  visao.setInt32(4, b0, true);
  visao.setInt32(8, c0, true);
  visao.setInt32(12, d0, true);
  return saida;
}
