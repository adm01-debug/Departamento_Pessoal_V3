// Fonte única das tabelas legais: vigência, norma, as duas opções da chave e a
// guarda contra cópia. O banco (`faixas_inss`/`faixas_irrf`) não alimenta mais o
// cálculo; a conferência dele está em faixasTributariasService.test.ts.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  comPolitica,
  conferirTabelas,
  consultar,
  DIVISOR_EC_141_LIGADO,
  divisorDaHora,
  divisoresDaHora,
  INSS,
  IRRF,
  PLR,
  POLITICA_SEM_TABELA,
  SALARIO_FAMILIA,
  SALARIO_MINIMO,
  salarioMinimo,
  SEGURO_DESEMPREGO,
  tabelaInss,
  tabelaIrrf,
  tabelaSalarioFamilia,
  TabelaLegalAusenteError,
  type Vigencia,
} from '../../../supabase/functions/_shared/tabelasLegais';
import { calcularINSS, calcularIRRF } from '../impostos';

const TODAS: Array<[string, Vigencia<unknown>[]]> = [
  ['salário mínimo', SALARIO_MINIMO],
  ['INSS', INSS],
  ['salário-família', SALARIO_FAMILIA],
  ['IRRF', IRRF],
  ['PLR', PLR],
  ['seguro-desemprego', SEGURO_DESEMPREGO],
  ['divisor atual', divisoresDaHora(false)],
  ['divisor da EC 141', divisoresDaHora(true)],
];

const diaSeguinte = (d: string) => {
  const [a, m, dia] = d.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, dia + 1)).toISOString().slice(0, 10);
};

<<<<<<< HEAD
describe('faixas do banco alimentam o cálculo', () => {
  it('sem override, o exercício não homologado em código continua recusado', () => {
    expect(() => calcularINSS(5000, 2028)).toThrow(/não homologada/);
||||||| parent of 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
describe('faixas do banco alimentam o cálculo', () => {
  it('sem override, o exercício não homologado em código continua recusado', () => {
    expect(() => calcularINSS(5000, 2027)).toThrow(/não homologada/);
=======
describe('vigências', () => {
  it.each(TODAS)('%s: sem buraco nem sobreposição, com norma e link em cada valor', (_nome, vigencias) => {
    vigencias.forEach((v, i) => {
      expect(v.de <= v.ate).toBe(true);
      if (i > 0) expect(v.de).toBe(diaSeguinte(vigencias[i - 1].ate));
      expect(v.norma.length).toBeGreaterThan(10);
      expect(v.link).toMatch(/^https:\/\//);
      if (v.valor === null) expect(v.previsao).toBeTruthy();
    });
>>>>>>> 73365cf364 (feat(folha): tabelas legais numa fonte só, por competência, e recusa sem tabela oficial)
  });

  it('usa a tabela da competência, não a de hoje', () => {
    expect(tabelaInss('2025-12').teto).toBe(8157.41);
    expect(tabelaInss('2026-01').teto).toBe(8475.55);
    expect(salarioMinimo('2026-12')).toBe(1621);
    expect(salarioMinimo('2027-01')).toBe(1743);
    expect(tabelaSalarioFamilia('2025-12')).toEqual({ cota: 65, limite: 1906.04 });
    expect(tabelaSalarioFamilia('2026-01')).toEqual({ cota: 67.54, limite: 1980.38 });
  });

  it('IRRF de 2025 troca em maio (Lei 15.191/2025) e a redução só começa em 2026', () => {
    expect(tabelaIrrf('2025-04')).toMatchObject({ simplificado: 564.8, reducao: null });
    expect(tabelaIrrf('2025-05')).toMatchObject({ simplificado: 607.2, reducao: null });
    expect(tabelaIrrf('2026-01').reducao?.a).toBe(978.62);
    // R$ 5.000 em 04/2025 e 05/2025, pelo desconto simplificado (menor base).
    // Abril: 5.000 − 564,80 = 4.435,20 × 22,5% − 662,77 = 335,15.
    // Maio:  5.000 − 607,20 = 4.392,80 × 22,5% − 675,49 = 312,89.
    expect(calcularIRRF(5000, 0, 0, false, '2025-04')).toBeCloseTo(335.15, 1);
    expect(calcularIRRF(5000, 0, 0, false, '2025-05')).toBeCloseTo(312.89, 1);
  });

  it('seguro-desemprego vira no dia 11 de janeiro', () => {
    expect(consultar(SEGURO_DESEMPREGO, 'seguro', '2026-01-10').valor.teto).toBe(2424.11);
    expect(consultar(SEGURO_DESEMPREGO, 'seguro', '2026-01-11').valor.teto).toBe(2518.65);
    expect(consultar(SEGURO_DESEMPREGO, 'seguro', '2027-01-10').valor.teto).toBe(2518.65);
    expect(() => consultar(SEGURO_DESEMPREGO, 'seguro', '2027-01-11')).toThrow(TabelaLegalAusenteError);
  });

  it('competência malformada é erro, nunca um ano padrão', () => {
    for (const ruim of ['', '2026', '2026-13', '2026-00', 'dezembro']) {
      expect(() => tabelaInss(ruim)).toThrow(/Competência inválida/);
    }
  });
});

describe('chave: competência sem tabela publicada', () => {
  it('nasce em "recusar"', () => {
    expect(POLITICA_SEM_TABELA).toBe('recusar');
  });

  it('(a) recusar: avisa quais faltam, quando saem, e não calcula', () => {
    expect(() => conferirTabelas('2027-01')).toThrow(
      'Cálculo não feito: falta a tabela oficial de INSS e de salário-família para 01/2027. ' +
        'A portaria costuma sair entre 9 e 13 de janeiro.'
    );
    expect(() => calcularINSS(3000, '2027-01')).toThrow(TabelaLegalAusenteError);
    expect(conferirTabelas('2026-12')).toEqual([]);
  });

  it('(b) provisória: calcula com a última publicada e diz quais são provisórias', () => {
    comPolitica('provisoria', () => {
      expect(conferirTabelas('2027-01')).toEqual(['INSS', 'salário-família']);
      expect(calcularINSS(3000, '2027-01')).toBe(calcularINSS(3000, '2026-12'));
      // O mínimo de 2027 já saiu: não é provisório.
      expect(salarioMinimo('2027-01')).toBe(1743);
      expect(conferirTabelas('2026-12')).toEqual([]);
    });
    expect(() => conferirTabelas('2027-01')).toThrow(TabelaLegalAusenteError);
  });

  it('(b) não estica para ano que ninguém conferiu', () => {
    comPolitica('provisoria', () => {
      expect(() => conferirTabelas('2028-01')).toThrow(TabelaLegalAusenteError);
      expect(() => calcularINSS(3000, '2024-06')).toThrow(TabelaLegalAusenteError);
    });
  });
});

describe('divisor da hora', () => {
  it('fica em 220 em qualquer competência até a decisão', () => {
    expect(DIVISOR_EC_141_LIGADO).toBe(false);
    for (const ref of ['2026-12-15', '2026-12-16', '2027-01', '2027-12-16']) expect(divisorDaHora(ref)).toBe(220);
    expect(divisorDaHora('2027-01', 180)).toBe(180);
    for (const vazio of [null, undefined, 0, '', 'x']) expect(divisorDaHora('2027-01', vazio)).toBe(220);
  });

  it('com a chave ligada segue o Decreto 13.173/2026: 210 em 16/12/2026 e 200 em 16/12/2027', () => {
    expect(divisorDaHora('2026-12-15', null, true)).toBe(220);
    expect(divisorDaHora('2026-12-16', null, true)).toBe(210);
    expect(divisorDaHora('2027-12-15', null, true)).toBe(210);
    expect(divisorDaHora('2027-12-16', null, true)).toBe(200);
    // Vale o mais favorável ao empregado.
    expect(divisorDaHora('2027-01', 220, true)).toBe(210);
    expect(divisorDaHora('2027-01', 180, true)).toBe(180);
  });
});

describe('ninguém copia a tabela', () => {
  const RAIZ = process.cwd();
  // Números que só existem nas tabelas legais.
  const LITERAIS =
    /\b(8157\.41|8475\.55|815_?741n?|847_?555n?|2793\.88|2902\.84|2259\.20?|2428\.80?|189\.59|607\.20?|564\.80?|978\.62|0\.133145|1980\.38|67\.54|1906\.04|7640\.80?|8214\.40?|2041\.39|2222\.17|2518\.65)\b/;
  const FONTE = join('supabase', 'functions', '_shared', 'tabelasLegais.ts');

  function arquivos(dir: string): string[] {
    return readdirSync(dir).flatMap((nome) => {
      const caminho = join(dir, nome);
      if (statSync(caminho).isDirectory()) return ['__tests__', 'mocks'].includes(nome) ? [] : arquivos(caminho);
      return /\.tsx?$/.test(nome) && !/[._]test\.tsx?$/.test(nome) ? [caminho] : [];
    });
  }

  it('tela e Edge Functions não repetem os números', () => {
    const copias = [...arquivos(join(RAIZ, 'src')), ...arquivos(join(RAIZ, 'supabase', 'functions'))]
      .map((c) => relative(RAIZ, c))
      .filter((c) => c !== FONTE && LITERAIS.test(readFileSync(join(RAIZ, c), 'utf8')));
    expect(copias, `Tabela legal copiada; importe de ${FONTE}`).toEqual([]);
  });
});
