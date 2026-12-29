import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { calcularINSS, tabelaIRRF } from '../impostos';
import { comPolitica } from '../../../supabase/functions/_shared/tabelasLegais';
import { salarioMinimo } from '../tabelas';
import { calcularInsalubridade } from '../beneficios';
import { calcularRescisaoCore } from '@/utils/rescisaoCalc';
import { colaboradorSchema } from '@/schemas/colaborador';

describe('exercício 2027', () => {
  it('salário mínimo de 2027 é R$ 1.743,00 (Decreto 13.219/2026) e 2028 falha fechado', () => {
    expect(salarioMinimo(2026)).toBe(1621);
    expect(salarioMinimo(2027)).toBe(1743);
    expect(() => salarioMinimo(2028)).toThrow(/falta a tabela oficial de salário mínimo para 12\/2028/);
    expect(calcularInsalubridade('maximo', 2027)).toBe(697.2);
  });

  it('IRRF de 2027 mantém a tabela em vigor; INSS usa a de 2026 até a portaria', () => {
    expect(tabelaIRRF(2027)).toEqual(tabelaIRRF(2026));
<<<<<<< HEAD
    expect(calcularINSS(5000, 2027)).toBe(calcularINSS(5000, 2026));
    expect(() => calcularINSS(5000, 2028)).toThrow(/Tabela INSS não homologada para 2028/);
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
    expect(() => calcularINSS(5000, 2027)).toThrow(/Tabela INSS não homologada para 2027/);
=======
    expect(() => calcularINSS(5000, 2027)).toThrow(/falta a tabela oficial de INSS para 12\/2027/);
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
  });

  const rescisao = (dataDesligamento: string) =>
    calcularRescisaoCore({
      salario: 1743,
      dataAdmissao: '2024-01-10',
      dataDesligamento,
      tipo: 'sem_justa_causa',
      avisoTrabalhado: false,
      feriasVencidas: false,
      saldoFGTS: 0,
    });

  it('rescisão de janeiro avisa e não calcula enquanto o INSS não sai', () => {
    expect(() => rescisao('2027-01-05')).toThrow(/falta a tabela oficial de INSS para 01\/2027/);
  });

  it('na opção provisória calcula, sai marcada, e o seguro usa o mínimo de 2027 como piso', () => {
    comPolitica('provisoria', () => {
      const r = rescisao('2027-01-05');
      expect(r.tabelasProvisorias).toEqual(['INSS']);
      expect(r.inss).toBeGreaterThan(0);
      // 05/01/2027 ainda está na tabela do seguro de 2026: 80% de 1.743 = 1.394,40, abaixo do piso.
      expect(r.seguroDesemprego.valorParcela).toBe(1743);
    });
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
