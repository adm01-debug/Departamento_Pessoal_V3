import { describe, expect, it } from 'vitest';
import { colaboradorFormSchema } from '../colaboradorFormSchema';
import { normalizarPayloadColaborador } from '../colaboradorPayload';

/**
 * Etapa 136 do QA (achado RN-24): insalubridade e periculosidade nao tinham
 * campo no banco nem no formulario, entao o adicional nunca entrava na folha.
 * O CHECK do banco aceita so o percentual da NR-15.
 */
const base = {
  nome_completo: 'Maria Silva',
  cpf: '52998224725',
  data_nascimento: '1990-05-10',
  nome_mae: 'Ana Silva',
  data_admissao: '2026-01-05',
  salario_base: 4_000,
  cargo: 'Operador',
  departamento: 'Producao',
};

describe('colaboradorFormSchema \u2014 adicionais de risco', () => {
  it('aceita os tres graus de insalubridade da NR-15', () => {
    for (const grau of ['10', '20', '40'] as const) {
      const r = colaboradorFormSchema.safeParse({ ...base, insalubridade_grau: grau });
      expect(r.success).toBe(true);
    }
  });

  it('rejeita grau fora do dominio do CHECK do banco', () => {
    const r = colaboradorFormSchema.safeParse({ ...base, insalubridade_grau: '30' });
    expect(r.success).toBe(false);
  });

  it('aceita sem adicional: grau nulo e periculosidade falsa por padrao', () => {
    const r = colaboradorFormSchema.safeParse({ ...base, insalubridade_grau: null });
    expect(r.success).toBe(true);
    expect(r.data?.periculosidade).toBe(false);
  });

  it('aceita periculosidade marcada', () => {
    const r = colaboradorFormSchema.safeParse({ ...base, periculosidade: true });
    expect(r.success).toBe(true);
    expect(r.data?.periculosidade).toBe(true);
  });

  it('grau em branco vira NULL no payload, nao string vazia', () => {
    const payload = normalizarPayloadColaborador({ ...base, insalubridade_grau: '  ', periculosidade: false });
    expect(payload.insalubridade_grau).toBeNull();
    expect(payload.periculosidade).toBe(false);
  });

  it('grau preenchido passa intacto', () => {
    const payload = normalizarPayloadColaborador({ ...base, insalubridade_grau: '40' });
    expect(payload.insalubridade_grau).toBe('40');
  });
});
