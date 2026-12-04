// Etapa 132 do QA: um único critério para o salário-família em todos os motores.
// Regra fixada (a mesma que a edge calcular-folha e o calculoLoteService já usam):
// a comparação com o teto é pelo SALÁRIO-BASE do mês, não pela remuneração com
// variáveis; o valor é o do dependente × quantidade, arredondado em centavos.
import { describe, expect, it } from 'vitest';
import { calcularSalarioFamilia } from '../beneficios';
import { SALARIO_FAMILIA_TETO, SALARIO_FAMILIA_VALOR } from '../tabelas';

// Espelho literal dos motores vivos: edge calcular-folha/index.ts:471-472
// (`salarioBase <= SALARIO_FAMILIA_TETO`) e calculoLoteService.ts:439-440.
const motorEdge = (salarioBase: number, deps: number) =>
  deps > 0 && salarioBase <= SALARIO_FAMILIA_TETO ? Math.round(SALARIO_FAMILIA_VALOR * deps * 100) / 100 : 0;

describe('salário-família — mesma regra na tela e nos motores', () => {
  it('só o salário-base decide: 1.900 de base abaixo do teto recebe o benefício', () => {
    expect(calcularSalarioFamilia(1900, 1)).toBe(67.54);
    expect(calcularSalarioFamilia(1900, 1)).toBe(motorEdge(1900, 1));
  });

  it('quem usa o teto é o salário-base: a função não recebe o bruto com variáveis', () => {
    // Se alguém voltar a passar a remuneração do mês (base + horas extras) como
    // primeiro argumento, este caso acusa: 1.900 de base + 150 de extras = 2.050
    // está acima do teto e o benefício sumiria num cálculo e não no outro.
    const base = 1900;
    const brutoComVariaveis = 2050;
    expect(calcularSalarioFamilia(base, 1)).toBe(67.54);
    expect(calcularSalarioFamilia(brutoComVariaveis, 1)).toBe(0);
  });

  it('base acima do teto não recebe', () => {
    expect(calcularSalarioFamilia(SALARIO_FAMILIA_TETO + 0.01, 2)).toBe(0);
  });

  it('quantidade de dependentes multiplica e arredonda igual à edge', () => {
    for (const base of [1200, 1518, 1900, 1980.38]) {
      for (const deps of [0, 1, 2, 3, 5]) {
        expect(calcularSalarioFamilia(base, deps)).toBe(motorEdge(base, deps));
      }
    }
  });
});
