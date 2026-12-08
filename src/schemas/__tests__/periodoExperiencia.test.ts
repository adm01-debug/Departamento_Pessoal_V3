import { describe, it, expect } from 'vitest';
import { periodoExperienciaSchema } from '@/schemas/colaboradorDetalhes';

const base = { colaborador_id: '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d', data_inicio: '2026-01-05' };

describe('periodoExperienciaSchema — CLT (admissao-o-0002)', () => {
  it('aceita o contrato padrão de 45 + 45 dias', () => {
    const r = periodoExperienciaSchema.safeParse({
      ...base,
      dias_total: 90,
      primeira_etapa_fim: '2026-02-18',
      segunda_etapa_fim: '2026-04-04',
    });
    expect(r.success).toBe(true);
  });

  it('recusa contrato de experiência acima de 90 dias (art. 445)', () => {
    const r = periodoExperienciaSchema.safeParse({ ...base, dias_total: 180 });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toMatch(/90 dias/);
  });

  it('recusa prorrogação que termina antes do fim da primeira etapa', () => {
    const r = periodoExperienciaSchema.safeParse({
      ...base,
      primeira_etapa_fim: '2026-02-18',
      segunda_etapa_fim: '2026-02-10',
    });
    expect(r.success).toBe(false);
  });
});
