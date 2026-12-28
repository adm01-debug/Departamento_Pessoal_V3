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

describe('money — truncCents não derruba centavo por erro de binário', () => {
  // Regressão: `Math.trunc(v * 100)` caía abaixo do inteiro em valores exatos
  // (2.01 * 100 = 200.99999999999997) e tirava um centavo que a IN RFB 2110 não
  // manda truncar. Pegava inclusive soma pura de valores exatos, como o
  // `trunc2(saldoSalario + avisoIndenizado + decimoTerceiro)` de rescisaoCalc.
  it('valor já exato em centavos atravessa intacto (200 mil valores)', () => {
    let perdidos = 0;
    for (let c = 1; c <= 200_000; c++) {
      if (Math.round(truncCents(c / 100) * 100) !== c) perdidos++;
    }
    expect(perdidos).toBe(0);
  });

  it('os casos que perdiam um centavo', () => {
    expect(truncCents(0.29)).toBe(0.29);
    expect(truncCents(0.57)).toBe(0.57);
    expect(truncCents(1.13)).toBe(1.13);
    expect(truncCents(2.01)).toBe(2.01);
    expect(truncCents(16.06)).toBe(16.06);
  });

  it('FGTS de 8% bate com a conta feita em centavos inteiros (2 milhões de bases)', () => {
    let divergentes = 0;
    for (let c = 1; c <= 2_000_000; c++) {
      const base = c / 100;
      const emCentavosInteiros = Math.trunc((centavos(base) * 8) / 100);
      if (Math.round(truncCents(base * 0.08) * 100) !== emCentavosInteiros) divergentes++;
    }
    expect(divergentes).toBe(0);
  });

  it('continua TRUNCANDO, nunca arredondando', () => {
    expect(truncCents(1.999)).toBe(1.99);
    expect(truncCents(0.999)).toBe(0.99);
    expect(truncCents(2.675)).toBe(2.67);
    expect(truncCents(10.005)).toBe(10);
    expect(truncCents(-1.999)).toBe(-1.99);
  });

  it('espelho da edge devolve o mesmo em 50 mil valores, inclusive negativos', () => {
    let divergentes = 0;
    for (let c = -25_000; c <= 25_000; c++) {
      if (edge.truncCents(c / 100) !== truncCents(c / 100)) divergentes++;
    }
    expect(divergentes).toBe(0);
  });
});
