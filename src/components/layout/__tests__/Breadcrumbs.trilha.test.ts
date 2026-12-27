import { describe, expect, it } from 'vitest';
import { montarTrilha } from '../Breadcrumbs';

describe('Breadcrumbs — E126 usa nomes do menu e não cria link morto', () => {
  it('/admin/sst/aso mostra grupo SST e o nome do item do menu', () => {
    const t = montarTrilha(['admin', 'sst', 'aso']);
    expect(t.map((c) => c.label)).toEqual(['SST / Saúde Ocupacional', 'ASO Workflow']);
    expect(t.every((c) => !c.link)).toBe(true);
  });

  it('/admin isolado não vira link morto', () => {
    const t = montarTrilha(['admin']);
    expect(t).toHaveLength(1);
    expect(t[0].link).toBe(false);
  });

  it('/colaboradores/:id usa o nome do menu e "Detalhes" sem link', () => {
    const t = montarTrilha(['colaboradores', 'abc-123']);
    expect(t[0].label).toBe('Colaboradores');
    expect(t[0].link).toBe(true);
    expect(t[1].label).toBe('Detalhes');
    expect(t[1].link).toBe(false);
  });

  it('/empresas/editar não cria link para /empresas/editar', () => {
    const t = montarTrilha(['empresas', 'editar']);
    expect(t[1]).toMatchObject({ label: 'Editar', link: false, isLast: true });
  });
});
