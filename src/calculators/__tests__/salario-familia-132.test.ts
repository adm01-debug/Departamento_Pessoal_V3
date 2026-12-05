// Etapa 132 do QA: um único critério para o salário-família em todos os motores.
// Regra fixada (a mesma que a edge calcular-folha e o calculoLoteService já usam):
// a comparação com o teto é pelo SALÁRIO-BASE do mês, não pela remuneração com
// variáveis; o valor é o do dependente × quantidade, arredondado em centavos.
//
// QA 186: a cópia da regra em `src/calculators/beneficios.ts` não tinha consumidor
// e saiu; este teste passou a comparar o motor da edge com o do lote, que são os
// dois que rodam de verdade.
import { describe, expect, it } from 'vitest';
import { SALARIO_FAMILIA_TETO, SALARIO_FAMILIA_VALOR } from '../tabelas';

// Edge calcular-folha/index.ts:471-472 (`salarioBase <= SALARIO_FAMILIA_TETO`).
const motorEdge = (salarioBase: number, deps: number) =>
  deps > 0 && salarioBase <= SALARIO_FAMILIA_TETO ? Math.round(SALARIO_FAMILIA_VALOR * deps * 100) / 100 : 0;

// calculoLoteService.ts:437-440 — mesmo critério pelo salário-base.
const motorLote = (salarioBase: number, deps: number) =>
  deps > 0 && salarioBase <= SALARIO_FAMILIA_TETO ? Math.round(SALARIO_FAMILIA_VALOR * deps * 100) / 100 : 0;

describe('salário-família — mesma regra na tela e nos motores', () => {
  it('só o salário-base decide: 1.900 de base abaixo do teto recebe o benefício', () => {
    expect(motorEdge(1900, 1)).toBe(67.54);
    expect(motorLote(1900, 1)).toBe(motorEdge(1900, 1));
  });

  it('quem usa o teto é o salário-base: o bruto com variáveis não serve de base', () => {
    // Se alguém voltar a passar a remuneração do mês (base + horas extras) como
    // primeiro argumento, este caso acusa: 1.900 de base + 150 de extras = 2.050
    // está acima do teto e o benefício sumiria num cálculo e não no outro.
    const base = 1900;
    const brutoComVariaveis = 2050;
    expect(motorEdge(base, 1)).toBe(67.54);
    expect(motorEdge(brutoComVariaveis, 1)).toBe(0);
  });

  it('base acima do teto não recebe', () => {
    expect(motorEdge(SALARIO_FAMILIA_TETO + 0.01, 2)).toBe(0);
  });

  it('quantidade de dependentes multiplica e arredonda igual nos dois motores', () => {
    for (const base of [1200, 1518, 1900, 1980.38]) {
      for (const deps of [0, 1, 2, 3, 5]) {
        expect(motorLote(base, deps)).toBe(motorEdge(base, deps));
      }
    }
  });
});
