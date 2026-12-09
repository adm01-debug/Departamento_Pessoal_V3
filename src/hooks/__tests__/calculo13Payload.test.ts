import { describe, it, expect } from 'vitest';
import { montarPayload13Salario } from '@/hooks/calculo13Payload';

const base = {
  colaboradorId: '3f6c0d3a-1111-4222-8333-444455556666',
  salario: 5000,
  mediaVariaveis: 250,
  dataAdmissao: '2022-01-10',
  anoReferencia: 2026,
  parcela: 1 as const,
  mesesAfastamento: 0,
  dependentesIRRF: 2,
  pensaoAlimenticia: 0,
};

describe('montarPayload13Salario', () => {
  it('traduz a tela para o contrato snake_case da edge (folha-paga-0020)', () => {
    const p = montarPayload13Salario(base, '9a8b7c6d-0000-4000-8000-111122223333');
    expect(p.colaborador_id).toBe(base.colaboradorId);
    expect(p.empresa_id).toBe('9a8b7c6d-0000-4000-8000-111122223333');
    expect(p.competencia).toBe('2026-12');
    expect(p.parcela).toBe('1');
    expect(p.salario_base).toBe(5000);
    expect(p.media_variaveis).toBe(250);
    expect(p.data_admissao).toBe('2022-01-10');
    expect(p.dependentes_irrf).toBe(2);
  });

  it('troca "simulacao" por uuid derivado (a edge exige uuid)', () => {
    const p = montarPayload13Salario({ ...base, colaboradorId: 'simulacao' });
    expect(p.colaborador_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(p.colaborador_id).not.toBe('simulacao');
  });

  it('sem empresa informada usa o mesmo uuid derivado, nunca uma empresa real', () => {
    const p = montarPayload13Salario(base, null);
    expect(p.empresa_id).toBe('00000000-0000-4000-8000-000000000000');
  });

  it('converte meses de afastamento em dias para a edge', () => {
    expect(montarPayload13Salario({ ...base, mesesAfastamento: 2 }).dias_afastamento_ano).toBe(60);
  });

  it('aceita parcela integral', () => {
    expect(montarPayload13Salario({ ...base, parcela: 'integral' }).parcela).toBe('integral');
  });
});
