import { describe, it, expect, vi, beforeEach } from 'vitest';

const getINSSTable = vi.fn();
const getIRRFTable = vi.fn();
const warn = vi.hoisted(() => vi.fn());

vi.mock('../dominioService', () => ({
  getINSSTable: (...a: unknown[]) => getINSSTable(...a),
  getIRRFTable: (...a: unknown[]) => getIRRFTable(...a),
}));

vi.mock('../loggerService', () => ({
  loggerService: { warn, error: vi.fn(), info: vi.fn() },
}));

import { conferirFaixasDoBanco } from '../faixasTributariasService';
import { calcularINSS } from '@/calculators/impostos';

const inss2026 = [
  { faixa: '1ª faixa', ano: 2026, limite: 1621, aliquota: 0.075, teto: null },
  { faixa: '2ª faixa', ano: 2026, limite: 2902.84, aliquota: 0.09, teto: null },
  { faixa: '3ª faixa', ano: 2026, limite: 4354.27, aliquota: 0.12, teto: null },
  { faixa: '4ª faixa', ano: 2026, limite: 8475.55, aliquota: 0.14, teto: 8475.55 },
];
const irrf2026 = [
  { faixa: '1ª faixa', ano: 2026, limite: 2428.8, aliquota: 0, deducao: 0 },
  { faixa: '2ª faixa', ano: 2026, limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { faixa: '3ª faixa', ano: 2026, limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { faixa: '4ª faixa', ano: 2026, limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { faixa: '5ª faixa', ano: 2026, limite: null, aliquota: 0.275, deducao: 908.73 },
];

beforeEach(() => {
  getINSSTable.mockReset().mockResolvedValue([]);
  getIRRFTable.mockReset().mockResolvedValue([]);
  warn.mockReset();
});

describe('conferirFaixasDoBanco', () => {
  it('cópia do banco igual à fonte única não gera aviso', async () => {
    getINSSTable.mockImplementation(async (ano: number) => (ano === 2026 ? inss2026 : []));
    getIRRFTable.mockImplementation(async (ano: number) => (ano === 2026 ? irrf2026 : []));
    expect(await conferirFaixasDoBanco(2026)).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('faixa alterada só no banco vira aviso e não muda o cálculo', async () => {
    const antes = calcularINSS(3000, '2026-12');
    getINSSTable.mockImplementation(async (ano: number) =>
      ano === 2026 ? inss2026.map((f, i) => (i === 0 ? { ...f, aliquota: 0.05 } : f)) : []
    );
    expect(await conferirFaixasDoBanco(2026)).toEqual(['INSS 2026']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(calcularINSS(3000, '2026-12')).toBe(antes);
  });

  it('ano publicado só no banco é acusado e o cálculo continua recusando', async () => {
    getINSSTable.mockImplementation(async (ano: number) =>
      ano === 2027 ? [{ faixa: '1ª faixa', ano: 2027, limite: 9000, aliquota: 0.1, teto: 9000 }] : []
    );
    expect(await conferirFaixasDoBanco(2026)).toEqual(['INSS 2027']);
    expect(() => calcularINSS(3000, '2027-01')).toThrow(/falta a tabela oficial de INSS/);
  });
});
