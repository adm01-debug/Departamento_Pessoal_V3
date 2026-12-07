import { describe, it, expect } from 'vitest';
import { calcularDSR as dsrBeneficios } from '../beneficios';
import { calcularDSR as dsrTrabalhistaBase } from '../trabalhista-base';
import { calcularDSR as dsrBarril } from '../trabalhistas';

// Passo 46 do QA: duas implementações de DSR podiam divergir. Agora as três
// portas de entrada (beneficios, trabalhista-base e o barril) devolvem o mesmo.
describe('calcularDSR unificado (Passo 46)', () => {
  const casos: Array<[number, number, number]> = [
    [1000, 26, 4],
    [1234.56, 25, 5],
    [500, 22, 6],
  ];

  it.each(casos)('mesma fórmula para total=%s diasUteis=%s domingos=%s', (total, diasUteis, domingos) => {
    const esperado = dsrTrabalhistaBase(total, diasUteis, domingos);
    expect(dsrBeneficios(total, diasUteis, domingos)).toBe(esperado);
    expect(dsrBarril(total, diasUteis, domingos)).toBe(esperado);
  });

  it('beneficios tambem devolve 0 para total negativo', () => {
    expect(dsrBeneficios(-100, 26, 4)).toBe(0);
  });
});
