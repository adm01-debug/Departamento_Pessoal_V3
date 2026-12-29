import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calcularINSS, limparFaixasDoBanco, publicarFaixasDoBanco, tabelaIRRF } from '../impostos';
import { salarioMinimo } from '../tabelas';
import { calcularInsalubridade } from '../beneficios';
import { calcularRescisaoCore } from '@/utils/rescisaoCalc';
import { colaboradorSchema } from '@/schemas/colaborador';

describe('exercício 2027', () => {
  afterEach(() => limparFaixasDoBanco());

  it('salário mínimo de 2027 é R$ 1.743,00 (Decreto 13.219/2026) e 2028 falha fechado', () => {
    expect(salarioMinimo(2026)).toBe(1621);
    expect(salarioMinimo(2027)).toBe(1743);
    expect(() => salarioMinimo(2028)).toThrow(/não homologado para o exercício 2028/);
    expect(calcularInsalubridade('maximo', 2027)).toBe(697.2);
  });

  it('IRRF de 2027 mantém a tabela em vigor; INSS usa a de 2026 até a portaria', () => {
    expect(tabelaIRRF(2027)).toEqual(tabelaIRRF(2026));
    expect(calcularINSS(5000, 2027)).toBe(calcularINSS(5000, 2026));
    expect(() => calcularINSS(5000, 2028)).toThrow(/Tabela INSS não homologada para 2028/);
  });

  it('com o INSS publicado, a rescisão de janeiro calcula e o seguro usa o mínimo de 2027', () => {
    // Faixas fictícias: provam o caminho, não são a tabela oficial.
    publicarFaixasDoBanco({ 2027: { faixas: [{ limite: 9000, aliquota: 0.1 }], teto: 9000 } }, undefined);
    const r = calcularRescisaoCore({
      salario: 1743,
      dataAdmissao: '2024-01-10',
      dataDesligamento: '2027-01-15',
      tipo: 'sem_justa_causa',
      avisoTrabalhado: false,
      feriasVencidas: false,
      saldoFGTS: 0,
    });
    expect(r.inss).toBeGreaterThan(0);
    expect(r.seguroDesemprego.valorParcela).toBe(1743);
  });
});

describe('piso do cadastro acompanha o ano', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const erroDePiso = (hoje: Date, data_admissao: string, salario_base: number) => {
    vi.setSystemTime(hoje);
    const completo = colaboradorSchema.safeParse({
      nome_completo: 'Pessoa Teste',
      cpf: '52998224725',
      data_nascimento: '1990-01-01',
      sexo: 'feminino',
      estado_civil: 'solteiro',
      nome_mae: 'Mãe Teste',
      cargo: 'Analista',
      departamento: 'RH',
      data_admissao,
      salario_base,
      tipo_contrato: 'clt',
    });
    return completo.success ? null : completo.error.issues.map((i) => i.message).join(' | ');
  };

  it('em 2026 aceita R$ 1.621; admissão ou edição em 2027 exige R$ 1.743', () => {
    expect(erroDePiso(new Date(2026, 11, 25), '2026-01-02', 1621)).toBeNull();
    expect(erroDePiso(new Date(2026, 11, 25), '2027-01-04', 1621)).toMatch(/R\$ 1743\.00/);
    expect(erroDePiso(new Date(2027, 0, 4), '2026-01-02', 1621)).toMatch(/R\$ 1743\.00/);
    expect(erroDePiso(new Date(2027, 0, 4), '2026-01-02', 1743)).toBeNull();
  });
});
