// Etapa 114 do QA: política única de arredondamento (ver docs/agentes/arredondamento.md).
import { describe, expect, it } from 'vitest';
import { centavos, reais, roundCents, somaCents, truncCents } from '../money';
import * as edge from '../../../supabase/functions/_shared/money.ts';

describe('money — centavos inteiros', () => {
  it('não perde o centavo no binário', () => {
    expect(centavos(2.675)).toBe(268);
    expect(centavos(1.005)).toBe(101);
    // -2.675 * 100 é exatamente -267.5: half-up vai para -267 (-2,67).
    expect(centavos(-2.675)).toBe(-267);
    expect(reais(268)).toBe(2.68);
  });

  it('tributo trunca e verba de pagamento arredonda', () => {
    expect(truncCents(100.567)).toBe(100.56);
    expect(roundCents(100.567)).toBe(100.57);
    expect(truncCents(100.565)).toBe(100.56);
    expect(roundCents(100.565)).toBe(100.57);
  });

  it('soma em centavos não acumula drift (0,10 + 0,20)', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(somaCents([0.1, 0.2])).toBe(0.3);
    expect(somaCents([0.015, 0.015])).toBe(0.04);
  });

  it('entrada inválida vira 0 em vez de NaN', () => {
    expect(centavos(NaN)).toBe(0);
    expect(truncCents(Infinity)).toBe(0);
    expect(roundCents(-Infinity)).toBe(0);
  });
});

describe('money — espelho da edge é idêntico', () => {
  const valores = [0, 0.005, 0.015, 1.005, 2.675, -2.675, 100.565, 100.567, 1587.3399, 12345.6789, -0.004];
  it('centavos', () => {
    for (const v of valores) expect(edge.centavos(v)).toBe(centavos(v));
  });
  it('truncCents', () => {
    for (const v of valores) expect(edge.truncCents(v)).toBe(truncCents(v));
  });
  it('roundCents', () => {
    for (const v of valores) expect(edge.roundCents(v)).toBe(roundCents(v));
  });
  it('somaCents', () => {
    expect(edge.somaCents([0.1, 0.2, 0.015])).toBe(somaCents([0.1, 0.2, 0.015]));
    expect(edge.somaCents(valores)).toBe(somaCents(valores));
  });
  it('reais', () => {
    for (const c of [0, 1, 99, 100, 2675, -2675]) expect(edge.reais(c)).toBe(reais(c));
  });
});
