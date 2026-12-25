import { describe, expect, it } from 'vitest';

import { criarTetoPorSessao, mascararTexto, mascararValor } from '@/lib/sentryPrivacidade';

describe('mascararTexto', () => {
  it('troca e-mail, CPF, telefone e token por marcadores', () => {
    expect(mascararTexto('falha ao salvar maria.silva@cliente.com.br')).toBe(
      'falha ao salvar [email]',
    );
    expect(mascararTexto('cpf 123.456.789-09 inválido')).toBe('cpf [cpf] inválido');
    expect(mascararTexto('cpf 12345678909 inválido')).toBe('cpf [cpf] inválido');
    expect(mascararTexto('contato (11) 98765-4321')).toBe('contato [telefone]');
    expect(mascararTexto('whats +55 11 987654321')).toBe('whats [telefone]');
    expect(
      mascararTexto('Bearer eyJhbGciOiJIUzI1NiIs.eyJzdWIiOiIxMjM0NTY3ODkw.SflKxwRJSMeKKF2QT4'),
    ).toBe('Bearer [token]');
  });

  it('não mexe em texto técnico comum', () => {
    const texto = "TypeError: Cannot read properties of undefined (reading 'map') at linha 120";
    expect(mascararTexto(texto)).toBe(texto);
    expect(mascararTexto('pedido 4512 com 300 itens em 2026-12-25')).toBe(
      'pedido 4512 com 300 itens em 2026-12-25',
    );
  });
});

describe('mascararValor', () => {
  it('percorre objetos e listas', () => {
    expect(
      mascararValor({ a: 'x@y.com', b: [{ c: 'cpf 123.456.789-09' }], d: 7, e: null }),
    ).toEqual({ a: '[email]', b: [{ c: 'cpf [cpf]' }], d: 7, e: null });
  });
});

describe('criarTetoPorSessao', () => {
  it('corta o mesmo erro depois do teto de repetição', () => {
    const cabe = criarTetoPorSessao(20, 2);
    expect(cabe('erro A')).toBe(true);
    expect(cabe('erro A')).toBe(true);
    expect(cabe('erro A')).toBe(false);
    expect(cabe('erro B')).toBe(true);
  });

  it('corta tudo depois do teto total', () => {
    const cabe = criarTetoPorSessao(3, 2);
    expect(cabe('1')).toBe(true);
    expect(cabe('2')).toBe(true);
    expect(cabe('3')).toBe(true);
    expect(cabe('4')).toBe(false);
  });
});
