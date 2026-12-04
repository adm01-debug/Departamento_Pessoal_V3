import { describe, expect, it } from 'vitest';
import { normalizarCPF, somenteDigitos, validarCPF, validarPIS } from '@/lib/documentos';

describe('validarCPF (Etapa 139)', () => {
  it('aceita CPF com dígitos verificadores corretos, com e sem máscara', () => {
    expect(validarCPF('52998224725')).toBe(true);
    expect(validarCPF('529.982.247-25')).toBe(true);
    expect(validarCPF('11144477735')).toBe(true);
  });

  it('rejeita CPF com todos os dígitos iguais', () => {
    expect(validarCPF('111.111.111-11')).toBe(false);
    expect(validarCPF('00000000000')).toBe(false);
  });

  it('rejeita CPF com dígito verificador errado e com tamanho diferente de 11', () => {
    expect(validarCPF('52998224724')).toBe(false);
    expect(validarCPF('5299822472')).toBe(false);
    expect(validarCPF('')).toBe(false);
    expect(validarCPF(null)).toBe(false);
  });
});

describe('validarPIS (Etapa 139)', () => {
  it('aceita PIS com dígito verificador correto', () => {
    expect(validarPIS('12012341235')).toBe(true);
    expect(validarPIS('120.1234.123-5')).toBe(true);
    expect(validarPIS('131.24567.89-6')).toBe(true);
  });

  it('rejeita PIS com dígito errado, repetido ou incompleto', () => {
    expect(validarPIS('12012341234')).toBe(false);
    expect(validarPIS('11111111111')).toBe(false);
    expect(validarPIS('1201234123')).toBe(false);
  });
});

describe('normalizarCPF', () => {
  it('devolve 11 dígitos preservando zero à esquerda perdido pela planilha', () => {
    expect(normalizarCPF('0123456789')).toBe('00123456789');
    expect(normalizarCPF('529.982.247-25')).toBe('52998224725');
    expect(normalizarCPF(null)).toBe('');
  });
});

it('somenteDigitos remove máscara', () => {
  expect(somenteDigitos('529.982.247-25')).toBe('52998224725');
});
