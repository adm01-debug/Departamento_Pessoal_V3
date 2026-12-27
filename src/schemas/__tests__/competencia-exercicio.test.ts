// A competência do holerite deixou de ser travada por lista de anos
// (`startsWith('2025-') || startsWith('2026-')`). Aquele refine derrubava a
// geração de holerite com 400 na virada do exercício, ANTES de qualquer
// cálculo: publicar as faixas do ano novo em `faixas_inss`/`faixas_irrf` não
// destravava nada. A homologação da tabela é decidida pelo motor
// (src/calculators/impostos.ts, supabase/functions/_shared/{inss,irrf}.ts),
// que falha fechado dizendo QUAL tabela falta.
import { describe, expect, it } from 'vitest';
import { holeriteSchema } from '../common';

const COLABORADOR = '3f1d0c6e-6c2b-4a5f-9f1e-2b7d8c9a0e11';

describe('holeriteSchema — competência por exercício', () => {
  it('aceita a virada do exercício (2027-01) em vez de recusar com 400', () => {
    const r = holeriteSchema.safeParse({ colaboradorId: COLABORADOR, competencia: '2027-01' });
    expect(r.success).toBe(true);
  });

  it.each(['2025-01', '2026-12', '2028-06'])('aceita %s', (competencia) => {
    expect(holeriteSchema.safeParse({ colaboradorId: COLABORADOR, competencia }).success).toBe(true);
  });

  it('recusa exercício anterior a 2025', () => {
    const r = holeriteSchema.safeParse({ colaboradorId: COLABORADOR, competencia: '2024-12' });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('anterior a 2025');
  });

  it('continua recusando competência malformada', () => {
    for (const competencia of ['2027-13', '2027-00', '2027', '27-01', '2027-1']) {
      expect(holeriteSchema.safeParse({ colaboradorId: COLABORADOR, competencia }).success).toBe(false);
    }
  });
});
