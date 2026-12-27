// Etapa 111 do QA: tabela de outro exercício nunca é usada.
// Antes: calcularINSS(5000, 2027) devolvia 501,51 (valor de 2026) enquanto a
// edge (_shared/inss.ts) recusava o mesmo caso — front inventava imposto.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { definirPoliticaParaTeste } from '../../../supabase/functions/_shared/tabelasLegais';
import { calcularINSS, calcularIRRF } from '../impostos';

describe('etapa 111 — motor do front falha fechado sem tabela oficial', () => {
  beforeEach(() => definirPoliticaParaTeste('recusar'));
  afterEach(() => definirPoliticaParaTeste());

  it('INSS recusa 2027 (acima do intervalo homologado)', () => {
    expect(() => calcularINSS(5000, 2027)).toThrow(/falta a tabela oficial de INSS para 12\/2027/);
  });

  it('INSS recusa 2024 (abaixo do intervalo homologado)', () => {
    expect(() => calcularINSS(5000, 2024)).toThrow(/falta a tabela oficial de INSS para 12\/2024/);
  });

  it('IRRF recusa 2027 em vez de usar a tabela de 2026', () => {
    // calcularIRRF aplica o INSS na base primeiro; ambos os exercícios são recusados.
    expect(() => calcularIRRF(5000, 0, 0, false, 2027)).toThrow(/falta a tabela oficial de INSS para 12\/2027/);
  });

  it('anos homologados continuam calculando', () => {
    expect(calcularINSS(5000, 2026)).toBeGreaterThan(0);
    expect(calcularINSS(5000, 2025)).toBeGreaterThan(0);
    expect(calcularIRRF(5000, 0, 0, false, 2025)).toBeGreaterThan(0);
  });
});
