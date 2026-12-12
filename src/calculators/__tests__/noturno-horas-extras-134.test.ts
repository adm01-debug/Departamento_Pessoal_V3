// Etapa 134 do QA: adicional noturno com hora reduzida e uma única calcularHorasExtras.
import { describe, expect, it } from 'vitest';
import { calcularAdicionalNoturno } from '../beneficios';
import { calcularHorasExtras } from '../trabalhista-base';

describe('adicional noturno — hora reduzida de 52min30s (CLT art. 73 §1º)', () => {
  it('50h noturnas sobre R$ 3.000 pagam R$ 155,84 (era 136,36 sem o fator 60/52,5)', () => {
    expect(calcularAdicionalNoturno(3000, 50, 220, 20)).toBe(155.84);
  });

  it('bate com a folha: valor-hora × 60/52,5 × 20% × horas', () => {
    const esperado = Math.round(((3000 / 220) * (60 / 52.5) * 0.2 * 50 + Number.EPSILON) * 100) / 100;
    expect(calcularAdicionalNoturno(3000, 50, 220, 20)).toBe(esperado);
  });

  it('jornada zero não produz Infinity', () => {
    expect(calcularAdicionalNoturno(3000, 10, 0)).toBe(0);
  });
});

describe('horas extras — só uma função com esse nome no código', () => {
  it('a versão canônica recebe (salário, jornada, horas, percentual)', () => {
    // Etapa 116: 3.000 / 220 x 1,5 x 10 = 204,5454... ? provento arredonda
    // half-up (204,55). Antes esta base truncava para 204,54, contra a
    // pol?tica de arredondamento (docs/agentes/arredondamento.md).
    expect(calcularHorasExtras(3000, 220, 10, 0.5)).toBe(204.55);
  });
});
