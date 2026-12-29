import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const getINSSTable = vi.fn();
const getIRRFTable = vi.fn();

vi.mock('../dominioService', () => ({
  getINSSTable: (...a: unknown[]) => getINSSTable(...a),
  getIRRFTable: (...a: unknown[]) => getIRRFTable(...a),
}));

vi.mock('../loggerService', () => ({
  loggerService: { warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { carregarFaixasDoBanco, resetarFaixasTributarias } from '../faixasTributariasService';
import { calcularINSS } from '@/calculators/impostos';

beforeEach(() => {
  getINSSTable.mockReset();
  getIRRFTable.mockReset();
  resetarFaixasTributarias();
});
afterEach(() => resetarFaixasTributarias());

describe('carregarFaixasDoBanco', () => {
  it('publica a tabela do banco no lugar da provisoria e o calculo passa a usa-la', async () => {
    getINSSTable.mockImplementation(async (ano?: number) =>
      ano === 2027
        ? [
            { faixa: '1ª faixa', ano: 2027, limite: 1800, aliquota: 0.08, teto: 9000 },
            { faixa: '2ª faixa', ano: 2027, limite: 9000, aliquota: 0.14, teto: 9000 },
          ]
        : []
    );
    getIRRFTable.mockResolvedValue([]);

    // Antes de carregar vale a tabela provisoria de 2027 (a de 2026); a do banco a substitui.
    expect(calcularINSS(1000, 2027)).toBe(75);
    await carregarFaixasDoBanco();
    expect(calcularINSS(1000, 2027)).toBeCloseTo(80, 2);
  });

  it('edge fora do ar nao derruba o calculo: fica com a constante', async () => {
    getINSSTable.mockRejectedValue(new Error('offline'));
    getIRRFTable.mockRejectedValue(new Error('offline'));

    const publicado = await carregarFaixasDoBanco();

    expect(publicado).toEqual({ inss: [], irrf: [] });
    expect(calcularINSS(3000, 2026)).toBeGreaterThan(0);
  });

  it('nao publica exercicio vazio vindo do banco', async () => {
    getINSSTable.mockResolvedValue([]);
    getIRRFTable.mockResolvedValue([]);
    const publicado = await carregarFaixasDoBanco();
    expect(publicado.inss).toEqual([]);
    expect(publicado.irrf).toEqual([]);
  });
});
