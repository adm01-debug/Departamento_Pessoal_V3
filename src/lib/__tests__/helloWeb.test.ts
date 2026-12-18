import { describe, it, expect } from 'vitest';
import { buildHelloChamadaUrl, helloBaseUrl } from '@/lib/helloWeb';

describe('helloBaseUrl', () => {
  it('cai no endereço de produção sem VITE_HELLO_URL', () => {
    expect(helloBaseUrl()).toBe('https://hello-v3.vercel.app');
  });
});

describe('buildHelloChamadaUrl', () => {
  it('monta a rota da central com o telefone normalizado', () => {
    expect(buildHelloChamadaUrl('(11) 98765-4321')).toBe(
      'https://hello-v3.vercel.app/calls?tel=5511987654321&origem=dp'
    );
  });

  it('não duplica o 55 de quem já vem com o país', () =>
    expect(buildHelloChamadaUrl('+55 11 98765-4321')).toContain('tel=5511987654321'));

  it('aceita telefone fixo de 10 dígitos', () =>
    expect(buildHelloChamadaUrl('1132654321')).toContain('tel=551132654321'));

  it('leva a referência do registro de origem', () =>
    expect(buildHelloChamadaUrl('11987654321', { ref: 'cand-1' })).toContain('ref=cand-1'));

  it('leva o nome do contato com encode', () =>
    expect(buildHelloChamadaUrl('11987654321', { nome: 'Ana & Cia' })).toContain('nome=Ana+%26+Cia'));

  it('omite ref e nome quando não informados', () => {
    const url = buildHelloChamadaUrl('11987654321');
    expect(url).not.toContain('ref=');
    expect(url).not.toContain('nome=');
  });

  it('null para número incompleto', () => expect(buildHelloChamadaUrl('98765432')).toBeNull());

  it('null para vazio, null e undefined', () => {
    expect(buildHelloChamadaUrl('')).toBeNull();
    expect(buildHelloChamadaUrl(null)).toBeNull();
    expect(buildHelloChamadaUrl(undefined)).toBeNull();
  });

  it('null para número com dígitos demais', () =>
    expect(buildHelloChamadaUrl('5511987654321999')).toBeNull());
});
