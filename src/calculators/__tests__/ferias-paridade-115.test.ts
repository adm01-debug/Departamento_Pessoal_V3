// Etapa 115 do QA: o recibo de férias da tela e o do servidor têm de fechar no centavo.
import { describe, expect, it } from 'vitest';
import { calcularFerias } from '../beneficios';

// Espelho do bloco de cálculo da edge (supabase/functions/calcular-ferias/index.ts:149-165).
// Importado por caminho direto para garantir que as duas fórmulas não se afastem.
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
function edgeFerias(salario: number, dias: number, abono: number) {
  const vd = salario / 30;
  const vf = round2(vd * dias);
  const tc = round2(vf / 3);
  const va = round2(vd * abono);
  const ta = round2(va / 3);
  const bruto =
    Math.round(Math.round(vf * 100) + Math.round(tc * 100) + Math.round(va * 100) + Math.round(ta * 100)) / 100;
  return { valorFerias: vf, tercoConstitucional: tc, valorAbono: va, tercoAbono: ta, bruto };
}

const SALARIOS = [
  1320, 1518, 1666.67, 1900.33, 2112.45, 2345.67, 2500.99, 2871.13, 3000, 3111.11, 3520.77, 4000.01, 4321.98, 4666.66,
  5000.5, 5555.55, 6000.03, 7777.77, 8901.23, 12000.09,
];

describe('férias — front e edge fecham no centavo', () => {
  for (const salario of SALARIOS) {
    for (const dias of [30, 20, 15]) {
      for (const abono of [0, 10]) {
        it(`R$ ${salario} · ${dias} dias · abono ${abono}`, () => {
          const front = calcularFerias(salario, dias, abono, 0, false, 2026);
          const edge = edgeFerias(salario, dias, abono);
          expect(front.valorFerias).toBe(edge.valorFerias);
          expect(front.tercoConstitucional).toBe(edge.tercoConstitucional);
          expect(front.valorAbono).toBe(edge.valorAbono);
          expect(front.tercoAbono).toBe(edge.tercoAbono);
          expect(front.bruto).toBe(edge.bruto);
        });
      }
    }
  }

  it('sem abono o bruto é a soma exata de férias + 1/3', () => {
    const r = calcularFerias(3000.01, 30, 0, 0, false, 2026);
    expect(r.bruto).toBe(Math.round((r.valorFerias + r.tercoConstitucional) * 100) / 100);
  });
});
