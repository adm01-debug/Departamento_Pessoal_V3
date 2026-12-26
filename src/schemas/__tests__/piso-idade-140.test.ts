import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { colaboradorSchema } from '@/schemas/colaborador';
import { SALARIO_MINIMO_2026 } from '@/calculators/tabelas';

// O piso acompanha o ano corrente: sem data fixa estes casos quebrariam na virada.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 1) });
});
afterAll(() => {
  vi.useRealTimers();
});

const base = () => ({
  nome_completo: 'Maria da Silva',
  cpf: '52998224725',
  data_nascimento: '1990-05-10',
  sexo: 'feminino',
  estado_civil: 'solteiro',
  nome_mae: 'Ana da Silva',
  nome_pai: undefined,
  rg: undefined,
  pis_pasep: undefined,
  email: '',
  telefone: undefined,
  celular: undefined,
  cep: undefined,
  logradouro: undefined,
  numero: undefined,
  complemento: undefined,
  bairro: undefined,
  cidade: undefined,
  uf: undefined,
  cargo: 'Analista',
  departamento: 'Administrativo',
  data_admissao: '2025-01-02',
  salario_base: 3000,
  tipo_contrato: 'clt' as const,
  jornada_reduzida: undefined,
  empresa_id: undefined,
});

describe('piso salarial na ficha (Etapa 140)', () => {
  it('recusa salário de R$ 1.000 sem justificativa', () => {
    const r = colaboradorSchema.safeParse({ ...base(), salario_base: 1000 });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.some((i) => i.path.join('.') === 'salario_base')).toBe(true);
    }
  });

  it('aceita aprendiz com salário de R$ 1.000 (piso próprio)', () => {
    const r = colaboradorSchema.safeParse({
      ...base(),
      salario_base: 1000,
      tipo_contrato: 'aprendiz',
      data_nascimento: '2007-03-01',
    });
    expect(r.success).toBe(true);
  });

  it('aceita contrato de jornada reduzida com meio salário mínimo', () => {
    const r = colaboradorSchema.safeParse({
      ...base(),
      salario_base: SALARIO_MINIMO_2026 / 2,
      jornada_reduzida: true,
    });
    expect(r.success).toBe(true);
  });

  it('aceita exatamente o salário mínimo e recusa um centavo abaixo', () => {
    expect(colaboradorSchema.safeParse({ ...base(), salario_base: SALARIO_MINIMO_2026 }).success).toBe(true);
    expect(colaboradorSchema.safeParse({ ...base(), salario_base: SALARIO_MINIMO_2026 - 0.01 }).success).toBe(false);
  });
});

describe('idade mínima na ficha (Etapa 140)', () => {
  it('recusa admissão com 13 anos', () => {
    const r = colaboradorSchema.safeParse({ ...base(), data_nascimento: '2012-06-01', data_admissao: '2026-01-02' });
    expect(r.success).toBe(false);
  });

  it('aceita 15 anos como aprendiz', () => {
    const r = colaboradorSchema.safeParse({
      ...base(),
      data_nascimento: '2011-01-01',
      data_admissao: '2026-06-01',
      tipo_contrato: 'aprendiz',
      salario_base: 1000,
    });
    expect(r.success).toBe(true);
  });

  it('recusa 15 anos em contrato que não é aprendiz', () => {
    const r = colaboradorSchema.safeParse({
      ...base(),
      data_nascimento: '2011-01-01',
      data_admissao: '2026-06-01',
      tipo_contrato: 'clt',
    });
    expect(r.success).toBe(false);
  });
});
