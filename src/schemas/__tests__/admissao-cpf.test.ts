import { describe, expect, it } from 'vitest';
import { admissaoSchema } from '../admissao';

/**
 * Item admissao-o-0074: o CPF ia para o banco sem dígito verificador. O
 * `NovaAdmissaoDialog` usa a mesma regra (`validarCPF`) antes de chamar o
 * serviço; este teste protege o contrato do schema.
 */
const base = {
  nome: 'Ana Souza',
  cargo: 'Analista',
  departamento: 'RH',
  data_prevista: '2026-12-20',
  salario_proposto: 4_000,
};

describe('admissaoSchema — CPF', () => {
  it('rejeita CPF com dígito verificador inválido', () => {
    const r = admissaoSchema.safeParse({ ...base, cpf: '111.111.111-11' });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('CPF inválido');
  });

  it('aceita CPF válido com máscara', () => {
    expect(admissaoSchema.safeParse({ ...base, cpf: '529.982.247-25' }).success).toBe(true);
  });

  it('aceita CPF ausente (campo opcional)', () => {
    expect(admissaoSchema.safeParse({ ...base, cpf: null }).success).toBe(true);
    expect(admissaoSchema.safeParse(base).success).toBe(true);
  });
});
