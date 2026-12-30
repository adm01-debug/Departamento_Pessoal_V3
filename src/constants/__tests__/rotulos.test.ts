import { describe, expect, it } from 'vitest';
import { rotulo, ROTULOS } from '@/constants/rotulos';

describe('rotulo', () => {
  it('traduz códigos conhecidos', () => {
    expect(rotulo('doenca_ocupacional')).toBe('Doença ocupacional');
    expect(rotulo('assedio')).toBe('Assédio');
    expect(rotulo('qrcode')).toBe('QR Code');
    expect(rotulo('VA')).toBe('Vale alimentação');
  });

  it('humaniza código desconhecido', () => {
    expect(rotulo('novo_valor')).toBe('Novo valor');
  });

  it('devolve o vazio pedido quando não há valor', () => {
    expect(rotulo(null)).toBe('—');
    expect(rotulo(undefined)).toBe('—');
    expect(rotulo('')).toBe('—');
    expect(rotulo('', 'Outros')).toBe('Outros');
  });

  it('mantém todas as chaves em minúsculas', () => {
    for (const chave of Object.keys(ROTULOS)) {
      expect(chave).toBe(chave.toLowerCase());
    }
  });
});
