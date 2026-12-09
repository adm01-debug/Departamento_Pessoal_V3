import { describe, it, expect } from 'vitest';
import * as barrel from '../index';

// Item outros-0432: calcularValeAlimentacao e calcularPlanoSaude existiam em
// ./beneficios mas nao saiam pelo barrel, entao quem importava de
// '@/calculators' nao os via. Este teste trava a superficie publica.
describe('barrel de calculators', () => {
  it('exporta calcularValeAlimentacao', () => {
    expect(typeof barrel.calcularValeAlimentacao).toBe('function');
  });

  it('exporta calcularPlanoSaude', () => {
    expect(typeof barrel.calcularPlanoSaude).toBe('function');
  });

  it('o valor do barrel e o mesmo do modulo de origem', async () => {
    const beneficios = await import('../beneficios');
    expect(barrel.calcularValeAlimentacao).toBe(beneficios.calcularValeAlimentacao);
    expect(barrel.calcularPlanoSaude).toBe(beneficios.calcularPlanoSaude);
  });
});
