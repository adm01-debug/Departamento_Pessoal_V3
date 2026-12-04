// Etapa 135 do QA: encargo da provisão vem de uma única fonte e conhece o regime.
import { describe, expect, it } from 'vitest';
import { calcularProvisao13, calcularProvisaoFerias } from '../rescisao';
import { ALIQUOTA_ENCARGOS_PROVISAO, aliquotaEncargosProvisao } from '../tabelas';

// Espelho da edge calcular-provisoes/index.ts:25-28,43-53 (bps + FGTS somados).
const edgeEncargos = (regime: string | null, anexo: string | null) => {
  const cheia = 0.2 + 0.03 + 0.058;
  const patronal = regime !== 'simples_nacional' ? cheia : anexo === 'IV' ? 0.2 + 0.03 : 0;
  return patronal + 0.08;
};

describe('provisão — alíquota única (era 0,3637 fixo)', () => {
  it('regime normal: encargo = 36,8% das férias + 1/3', () => {
    // 5.000 de base, 12/12 de período aquisitivo => 5.000 + 1.666,66 de terço
    const r = calcularProvisaoFerias(5000, 12);
    expect(r.provisaoFerias).toBe(5000);
    expect(r.provisaoTerco).toBe(1666.66);
    expect(r.provisaoEncargos).toBe(2453.33); // 36,8% de 6.666,66
  });

  it('valor antigo (36,37%) ficou para trás', () => {
    const r = calcularProvisaoFerias(5000, 12);
    const antigo = Math.trunc((5000 + 1666.66) * 0.3637 * 100) / 100;
    expect(r.provisaoEncargos).toBeGreaterThan(antigo);
  });

  it('a alíquota do motor bate com o espelho da edge nos três regimes', () => {
    expect(aliquotaEncargosProvisao('lucro_real')).toBeCloseTo(edgeEncargos('lucro_real', null), 10);
    expect(aliquotaEncargosProvisao('simples_nacional', 'III')).toBeCloseTo(edgeEncargos('simples_nacional', 'III'), 10);
    expect(aliquotaEncargosProvisao('simples_nacional', 'IV')).toBeCloseTo(edgeEncargos('simples_nacional', 'IV'), 10);
    expect(aliquotaEncargosProvisao(null)).toBeCloseTo(edgeEncargos(null, null), 10);
  });

  it('Simples Nacional provisiona menos que regime normal', () => {
    const normal = calcularProvisao13(5000, 12);
    const simples = calcularProvisao13(5000, 12, 'simples_nacional', 'III');
    expect(simples.provisaoEncargos).toBeLessThan(normal.provisaoEncargos);
    expect(simples.provisaoEncargos).toBe(400); // 8% de FGTS sobre 5.000
  });

  it('13º no regime normal: 36,8% da provisão', () => {
    const r = calcularProvisao13(5000, 12);
    expect(r.provisao13).toBe(5000);
    expect(r.provisaoEncargos).toBe(1840);
  });

  it('a constante exportada continua sendo a fonte (36,8% no padrão)', () => {
    expect(ALIQUOTA_ENCARGOS_PROVISAO.padrao).toBeCloseTo(0.368, 10);
  });
});
