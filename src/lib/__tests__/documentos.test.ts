import { describe, expect, it } from 'vitest';
import { normalizarCPF, somenteDigitos, validarCNPJ, validarCPF, validarPIS } from '@/lib/documentos';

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

describe('validarCNPJ', () => {
  it('aceita CNPJ real com os dois dígitos corretos, com ou sem máscara', () => {
    // Banco do Brasil, Correios e um CNPJ de teste clássico.
    expect(validarCNPJ('00000000000191')).toBe(true);
    expect(validarCNPJ('34028316000103')).toBe(true);
    expect(validarCNPJ('11222333000181')).toBe(true);
    expect(validarCNPJ('11.222.333/0001-81')).toBe(true);
  });

  it('rejeita dígito verificador errado', () => {
    // Só o último dígito muda em relação ao válido acima.
    expect(validarCNPJ('11222333000182')).toBe(false);
    // Só o primeiro dígito verificador muda.
    expect(validarCNPJ('11222333000171')).toBe(false);
  });

  it('rejeita comprimento errado, repetição e entrada vazia', () => {
    expect(validarCNPJ('1122233300018')).toBe(false);
    expect(validarCNPJ('112223330001811')).toBe(false);
    expect(validarCNPJ('11111111111111')).toBe(false);
    expect(validarCNPJ('00000000000000')).toBe(false);
    expect(validarCNPJ('')).toBe(false);
    expect(validarCNPJ(null)).toBe(false);
    expect(validarCNPJ(undefined)).toBe(false);
  });

  it('rejeita CNPJ alfanumérico enquanto a base for numérica', () => {
    // Nota Técnica RFB 2025.001 — ver comentário em validarCNPJ.
    expect(validarCNPJ('12ABC34501DE35')).toBe(false);
  });
});
