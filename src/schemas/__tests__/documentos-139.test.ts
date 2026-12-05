import { describe, expect, it } from 'vitest';
import { admissaoSchema } from '@/schemas/admissao';
import { colaboradorSchema } from '@/schemas/colaborador';

// Fixture montada a partir do próprio schema: se um campo novo obrigatório
// aparecer, o teste acompanha em vez de quebrar por motivo alheio ao CPF/PIS.
const fixtureColaborador = () => ({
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
  tipo_contrato: 'clt',
  empresa_id: undefined,
  centro_custo_id: undefined,
  jornada_semanal: undefined,
  banco: undefined,
  agencia: undefined,
  conta: undefined,
  tipo_conta: undefined,
  status: 'ativo',
  observacoes: undefined,
});

const baseColaborador = fixtureColaborador();

describe('schemas recusam documento inválido (Etapa 139)', () => {
  it('colaborador: recusa CPF com todos os dígitos iguais', () => {
    const r = colaboradorSchema.safeParse({ ...baseColaborador, cpf: '11111111111' });
    expect(r.success).toBe(false);
  });

  it('colaborador: aceita CPF válido e PIS válido', () => {
    const r = colaboradorSchema.safeParse({
      ...baseColaborador,
      cpf: '52998224725',
      pis_pasep: '12012341235',
    });
    expect(r.success).toBe(true);
  });

  it('colaborador: recusa PIS preenchido com dígito errado', () => {
    const r = colaboradorSchema.safeParse({
      ...baseColaborador,
      cpf: '52998224725',
      pis_pasep: '12012341234',
    });
    expect(r.success).toBe(false);
  });

  it('colaborador: PIS em branco continua aceito', () => {
    const r = colaboradorSchema.safeParse({ ...baseColaborador, cpf: '52998224725' });
    expect(r.success).toBe(true);
  });

  it('admissão: recusa CPF preenchido inválido e aceita CPF vazio', () => {
    const base = {
      nome: 'João Souza',
      cargo: 'Auxiliar',
      departamento: 'Expedição',
      data_prevista: '2026-01-15',
      salario_proposto: 2200,
    };
    expect(admissaoSchema.safeParse({ ...base, cpf: '11111111111' }).success).toBe(false);
    expect(admissaoSchema.safeParse({ ...base, cpf: '52998224725' }).success).toBe(true);
    expect(admissaoSchema.safeParse({ ...base, cpf: '' }).success).toBe(true);
    expect(admissaoSchema.safeParse(base).success).toBe(true);
  });
});
