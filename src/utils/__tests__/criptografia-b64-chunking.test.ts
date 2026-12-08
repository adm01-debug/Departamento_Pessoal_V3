import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Item edge-funct-0107: `btoa(String.fromCharCode(...bytes))` estoura o limite
// de argumentos da engine (~65K) e derrubava a edge `criptografia` com
// RangeError em payloads grandes (aceitos até 128KB). O helper agora converte
// em blocos. Este teste roda o trecho real do arquivo da função e prova que:
//   (a) 128KB converte sem estourar;  (b) o resultado é igual ao btoa direto.
const fonte = readFileSync(join(process.cwd(), 'supabase/functions/criptografia/index.ts'), 'utf8');

function extrairB64(): (buf: Uint8Array) => string {
  const inicio = fonte.indexOf('const B64_CHUNK');
  const fim = fonte.indexOf('function fromB64');
  expect(inicio).toBeGreaterThan(-1);
  expect(fim).toBeGreaterThan(inicio);
  const trecho = fonte.slice(inicio, fim).replace(/\(buf: ArrayBuffer \| Uint8Array\): string/, '(buf)');
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  return new Function(`${trecho}; return b64;`)() as (buf: Uint8Array) => string;
}

describe('criptografia — conversão base64 em blocos (edge-funct-0107)', () => {
  it('converte 128KB sem estourar o limite de argumentos', () => {
    const b64 = extrairB64();
    const bytes = new Uint8Array(128 * 1024).map((_, i) => i % 256);
    expect(b64(bytes).length).toBe(Math.ceil(bytes.length / 3) * 4);
  });

  it('produz o mesmo resultado do btoa direto em buffers pequenos', () => {
    const b64 = extrairB64();
    const bytes = new Uint8Array([0, 1, 2, 250, 255]);
    expect(b64(bytes)).toBe(btoa(String.fromCharCode(...bytes)));
  });
});
