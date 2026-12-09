import { describe, expect, it } from 'vitest';
import { colaboradorFormSchema } from '../colaboradorFormSchema';

/**
 * Item colaborado-0312: o schema do formulário só contava 11 caracteres, então
 * CPF com dígito verificador errado passava e ia para o banco.
 */
const base = {
  nome_completo: 'Maria Silva',
  cpf: '52998224725',
  data_nascimento: '1990-05-10',
  nome_mae: 'Ana Silva',
  data_admissao: '2026-01-05',
  salario_base: 4_000,
  cargo: 'Analista',
  departamento: 'RH',
};

describe('colaboradorFormSchema — CPF', () => {
  it('rejeita CPF com 11 dígitos e dígito verificador inválido', () => {
    const r = colaboradorFormSchema.safeParse({ ...base, cpf: '11111111111' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('CPF inválido');
  });

  it('aceita CPF válido', () => {
    expect(colaboradorFormSchema.safeParse(base).success).toBe(true);
  });
});
