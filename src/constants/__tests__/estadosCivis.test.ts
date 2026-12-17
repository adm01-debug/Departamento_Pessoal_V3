import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  ESTADOS_CIVIS,
  ESTADOS_CIVIS_OPCOES,
  ESTADOS_CIVIS_VALORES,
  rotuloEstadoCivil,
} from '@/constants/estadosCivis';

describe('estados civis', () => {
  it('rotula todos os valores e não repete valor', () => {
    const valores = ESTADOS_CIVIS.map((e) => e.value);
    expect(new Set(valores).size).toBe(valores.length);
    for (const e of ESTADOS_CIVIS) {
      expect(rotuloEstadoCivil(e.value)).toBe(e.label);
    }
  });

  it('o enum do zod aceita exatamente os valores da constante', () => {
    const schema = z.enum(ESTADOS_CIVIS_VALORES);
    for (const valor of ESTADOS_CIVIS_VALORES) {
      expect(schema.safeParse(valor).success).toBe(true);
    }
    expect(schema.safeParse('namorando').success).toBe(false);
  });

  it('as opções do formulário têm a mesma grafia que os rótulos', () => {
    expect(ESTADOS_CIVIS_OPCOES.map((o) => o.value)).toEqual([...ESTADOS_CIVIS_VALORES]);
    expect(rotuloEstadoCivil('uniao_estavel')).toBe('União estável');
  });

  it('valor vazio ou desconhecido não quebra a tela', () => {
    expect(rotuloEstadoCivil(null)).toBe('');
    expect(rotuloEstadoCivil(undefined)).toBe('');
    expect(rotuloEstadoCivil('outro')).toBe('outro');
  });
});
