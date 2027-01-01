// E028, ponto 3 do coordenador: com uma vigência de 2027 já lançada na fonte,
// o cálculo de 01/2027 passa a usar a tabela nova e o aviso de provisório some.
//
// Os valores abaixo são FICTÍCIOS e existem só neste teste: não vão para a
// fonte real (`supabase/functions/_shared/tabelasLegais.ts`) nem para produção.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { avisoProvisorio, conferirTabelas } from '../../../supabase/functions/_shared/tabelasLegais';

/**
 * Monta a fonte com a portaria de 2027 lançada (valores fictícios) e carrega
 * os módulos de novo, como se o arquivo da fonte tivesse sido editado.
 * Devolve `consultar`, `conferirTabelas` e o motor real de INSS.
 */
async function comPortariaFicticia() {
  vi.resetModules();
  const fonte = await import('../../../supabase/functions/_shared/tabelasLegais.ts');
  const ficticio = {
    de: '2027-01-01',
    ate: '2027-12-31',
    norma: 'Portaria Interministerial MPS/MF nº 99 (simulação, E028)',
    link: 'https://www.gov.br/previdencia/pt-br',
  };
  fonte.INSS.splice(-1, 1, {
    ...ficticio,
    valor: {
      teto: 2000,
      faixas: [
        { limite: 1800, aliquota: 0.075 },
        { limite: 2000, aliquota: 0.09 },
      ],
    },
  });
  fonte.SALARIO_FAMILIA.splice(-1, 1, { ...ficticio, valor: { cota: 70, limite: 2000 } });
  const inss = await import('../../../supabase/functions/_shared/inss.ts');
  return { ...fonte, calcularINSS: inss.calcularINSS };
}

describe('E028: portaria de 2027 lançada na fonte', () => {
  afterEach(() => {
    vi.resetModules();
  });

  it('antes da portaria, 01/2027 é provisório e o aviso aparece', () => {
    expect(conferirTabelas('2027-01')).toEqual(['INSS', 'salário-família']);
    expect(avisoProvisorio(conferirTabelas('2027-01'))).toBe(
      'PROVISÓRIO: calculado com a última tabela publicada de INSS e salário-família. Será recalculado quando sair a tabela oficial.',
    );
  });

  it('com a portaria, o motor real de INSS de 01/2027 usa a tabela nova', async () => {
    const antes = await import('../../../supabase/functions/_shared/inss.ts');
    const com2026 = antes.calcularINSS(3000, '2027-01');
    expect(com2026).toBe(antes.calcularINSS(3000, '2026-12'));

    const { calcularINSS, consultar, INSS } = await comPortariaFicticia();
    // 1.800 x 7,5% + 200 x 9% = 153,00, já que o teto fictício é 2.000.
    expect(calcularINSS(3000, '2027-01')).toBe(153);
    expect(calcularINSS(3000, '2027-01')).not.toBe(com2026);
    expect(consultar(INSS, 'INSS', '2027-01')).toMatchObject({
      provisoria: false,
      norma: 'Portaria Interministerial MPS/MF nº 99 (simulação, E028)',
    });
  });

  it('com a portaria, o aviso de provisório some (e 12/2026 não muda)', async () => {
    const { conferirTabelas: conferir } = await comPortariaFicticia();
    expect(conferir('2027-01')).toEqual([]);
    expect(conferir('2027-01')).not.toContain('INSS');
    expect(conferir('2026-12')).toEqual([]);
  });

  it('a troca não invade competência fechada: o teto de 12/2026 continua o oficial', async () => {
    const { consultar, INSS } = await comPortariaFicticia();
    expect(consultar(INSS, 'INSS', '2026-12').valor.teto).toBe(8475.55);
    expect(consultar(INSS, 'INSS', '2027-01').valor.teto).toBe(2000);
  });
});
