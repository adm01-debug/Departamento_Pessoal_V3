// Etapa 111 do QA: tabela de outro exercício nunca é usada.
// Antes: calcularINSS(5000, 2028) devolvia 501,51 (valor de 2026) enquanto a
// edge (_shared/inss.ts) recusava o mesmo caso — front inventava imposto.
import { describe, expect, it } from 'vitest';
import { calcularINSS, calcularIRRF } from '../impostos';

<<<<<<< HEAD
describe('etapa 111 — motor do front falha fechado sem tabela homologada', () => {
  it('INSS recusa 2028 (acima do intervalo homologado)', () => {
    expect(() => calcularINSS(5000, 2028)).toThrow(/Tabela INSS não homologada para 2028/);
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
describe('etapa 111 — motor do front falha fechado sem tabela homologada', () => {
  it('INSS recusa 2027 (acima do intervalo homologado)', () => {
    expect(() => calcularINSS(5000, 2027)).toThrow(/Tabela INSS não homologada para 2027/);
=======
describe('etapa 111 — motor do front falha fechado sem tabela oficial', () => {
  it('INSS recusa 2027 (acima do intervalo homologado)', () => {
    expect(() => calcularINSS(5000, 2027)).toThrow(/falta a tabela oficial de INSS para 12\/2027/);
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
  });

  it('INSS recusa 2024 (abaixo do intervalo homologado)', () => {
    expect(() => calcularINSS(5000, 2024)).toThrow(/falta a tabela oficial de INSS para 12\/2024/);
  });

  it('IRRF recusa 2028 em vez de usar a tabela de 2026', () => {
    // calcularIRRF aplica o INSS na base primeiro; ambos os exercícios são recusados.
<<<<<<< HEAD
    expect(() => calcularIRRF(5000, 0, 0, false, 2028)).toThrow(/não homologada para 2028/);
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
    expect(() => calcularIRRF(5000, 0, 0, false, 2027)).toThrow(/não homologada para 2027/);
=======
    expect(() => calcularIRRF(5000, 0, 0, false, 2027)).toThrow(/falta a tabela oficial de INSS para 12\/2027/);
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
  });

  it('anos homologados continuam calculando', () => {
    expect(calcularINSS(5000, 2026)).toBeGreaterThan(0);
    expect(calcularINSS(5000, 2025)).toBeGreaterThan(0);
    expect(calcularIRRF(5000, 0, 0, false, 2025)).toBeGreaterThan(0);
  });
});
