import { describe, it, expect } from 'vitest';
import { buildZappConversaUrl, normalizarTelefoneZapp, zappBaseUrl } from '@/lib/zappWeb';

describe('zappBaseUrl', () => {
  it('cai no endereço de produção sem VITE_ZAPP_URL', () => {
    expect(zappBaseUrl()).toBe('https://zapp-web-v2.vercel.app');
  });
});

describe('normalizarTelefoneZapp', () => {
  it('celular de 11 dígitos ganha o 55', () => expect(normalizarTelefoneZapp('(11) 98765-4321')).toBe('5511987654321'));
  it('não duplica o 55 de quem já vem com o país', () =>
    expect(normalizarTelefoneZapp('+55 11 98765-4321')).toBe('5511987654321'));
  it('fixo de 10 dígitos', () => expect(normalizarTelefoneZapp('1132654321')).toBe('551132654321'));
  it('null para número incompleto', () => expect(normalizarTelefoneZapp('98765432')).toBeNull());
  it('null para vazio, null e undefined', () => {
    expect(normalizarTelefoneZapp('')).toBeNull();
    expect(normalizarTelefoneZapp(null)).toBeNull();
    expect(normalizarTelefoneZapp(undefined)).toBeNull();
  });
  it('null para dígitos demais', () => expect(normalizarTelefoneZapp('5511987654321999')).toBeNull());
});

describe('buildZappConversaUrl', () => {
  it('monta a rota com telefone, origem e a mensagem', () => {
    const url = buildZappConversaUrl('11987654321', { texto: 'Olá, título vencido' });
    expect(url).toContain('view=inbox');
    expect(url).toContain('telefone=5511987654321');
    expect(url).toContain('origem=dp');
    expect(url).toContain('texto=Ol%C3%A1%2C+t%C3%ADtulo+vencido');
  });

  it('inclui o id do título em ref', () => {
    expect(buildZappConversaUrl('11987654321', { ref: 'cr-7' })).toContain('ref=cr-7');
  });

  it('omite texto quando vem vazio ou só com espaços', () => {
    expect(buildZappConversaUrl('11987654321', { texto: '   ' })).not.toContain('texto=');
    expect(buildZappConversaUrl('11987654321')).not.toContain('texto=');
  });

  it('corta o texto em 2000 caracteres', () => {
    const url = buildZappConversaUrl('11987654321', { texto: 'a'.repeat(2500) }) as string;
    const texto = new URL(url).searchParams.get('texto');
    expect(texto).toHaveLength(2000);
  });

  it('null quando o telefone não serve', () => {
    expect(buildZappConversaUrl('4321', { texto: 'oi' })).toBeNull();
    expect(buildZappConversaUrl(null)).toBeNull();
  });
});
