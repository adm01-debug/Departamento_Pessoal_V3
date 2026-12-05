import { describe, expect, it } from 'vitest';
import { cifrarCompativel, decifrarCompativel } from '../cofreLocal';
import { md5 } from '../md5Legado';

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

describe('md5Legado — vetores do RFC 1321', () => {
  it.each([
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['The quick brown fox jumps over the lazy dog', '9e107d9d372bb6826bd81d3542a419d6'],
    ['a'.repeat(1000), 'cabe45dcc9ae5b66ba86600cca6b8ba8'],
  ])('digere %j', (entrada, esperado) => {
    expect(hex(md5(new TextEncoder().encode(entrada)))).toBe(esperado);
  });
});

describe('cofreLocal — envelope do CryptoJS.AES.encrypt', () => {
  // Blob gerado pelo `crypto-js` (CryptoJS.AES.encrypt(plain, senha).toString()):
  // se este teste cair, as filas já gravadas no navegador deixam de abrir.
  const LEGADO =
    'U2FsdGVkX19G7nnlH8XOdkgB5QRQKnmmuQV9Dza8gpz8zdNjbOGf69gHMq4wYwPV/xn/UDQO+PGqQJD8+brPzORFf5wD9yW0MJG83KzDrEMWlprTcksqSavZBuJ0JtMF';
  const SENHA = 'abcdef0123456789abcdef0123456789';
  const TEXTO = JSON.stringify([{ id: '1', tipo: 'entrada', ts: '2026-01-01T08:00:00Z', acento: 'ação' }]);

  it('abre o blob legado gravado pelo crypto-js', async () => {
    expect(await decifrarCompativel(LEGADO, SENHA)).toBe(TEXTO);
  });

  it('cifra e decifra preservando o texto', async () => {
    const blob = await cifrarCompativel(TEXTO, SENHA);
    expect(blob.startsWith('U2FsdGVkX1')).toBe(true);
    expect(await decifrarCompativel(blob, SENHA)).toBe(TEXTO);
  });

  it('gera sal novo a cada cifragem (sem blob determinístico)', async () => {
    expect(await cifrarCompativel(TEXTO, SENHA)).not.toBe(await cifrarCompativel(TEXTO, SENHA));
  });

  it('recusa senha errada e blob fora do envelope', async () => {
    await expect(decifrarCompativel(LEGADO, 'outra-senha')).rejects.toThrow();
    await expect(decifrarCompativel('nao-e-base64-de-envelope', SENHA)).rejects.toThrow();
  });
});
