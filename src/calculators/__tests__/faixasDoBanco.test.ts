// Fonte única das tabelas legais: vigência, norma, as duas opções da chave e a
// guarda contra cópia. O banco (`faixas_inss`/`faixas_irrf`) não alimenta mais o
// cálculo; a conferência dele está em faixasTributariasService.test.ts.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { jornadaPorExtenso } from '@/utils/jornadaPorExtenso';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  comPolitica,
  conferirTabelas,
  consultar,
  definirPoliticaParaTeste,
  divisorDaHora,
  divisoresDoMes,
  divisorSemDia,
  INSS,
  IRRF,
  jornadaPadrao,
  lerDivisores,
  lerJornadas,
  pesoDaHora,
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
];

const diaSeguinte = (d: string) => {
  const [a, m, dia] = d.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, dia + 1)).toISOString().slice(0, 10);
};

describe('vigências', () => {
  beforeEach(() => definirPoliticaParaTeste('recusar'));
  afterEach(() => definirPoliticaParaTeste());

  it.each(TODAS)('%s: sem buraco nem sobreposição, com norma e link em cada valor', (_nome, vigencias) => {
    vigencias.forEach((v, i) => {
      expect(v.de <= v.ate).toBe(true);
      if (i > 0) expect(v.de).toBe(diaSeguinte(vigencias[i - 1].ate));
      expect(v.norma.length).toBeGreaterThan(10);
      expect(v.link).toMatch(/^https:\/\//);
      if (v.valor === null) expect(v.previsao).toBeTruthy();
    });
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
  it('vale "provisoria" (decisão do dono, 27/12/2026)', () => {
    expect(POLITICA_SEM_TABELA).toBe('provisoria');
    expect(conferirTabelas('2027-01')).toEqual(['INSS', 'salário-família']);
  });

  it('(a) recusar: avisa quais faltam, quando saem, e não calcula', () => {
    comPolitica('recusar', () => {
      expect(() => conferirTabelas('2027-01')).toThrow(
        'Cálculo não feito: falta a tabela oficial de INSS e salário-família para 01/2027. ' +
          'A portaria costuma sair entre 9 e 13 de janeiro.'
      );
      expect(() => calcularINSS(3000, '2027-01')).toThrow(TabelaLegalAusenteError);
      expect(conferirTabelas('2026-12')).toEqual([]);
    });
  });

  it('(b) provisória: calcula com a última publicada e diz quais são provisórias', () => {
    comPolitica('provisoria', () => {
      expect(conferirTabelas('2027-01')).toEqual(['INSS', 'salário-família']);
      expect(calcularINSS(3000, '2027-01')).toBe(calcularINSS(3000, '2026-12'));
      // O mínimo de 2027 já saiu: não é provisório.
      expect(salarioMinimo('2027-01')).toBe(1743);
      expect(conferirTabelas('2026-12')).toEqual([]);
    });
  });

  it('(b) não estica para ano que ninguém conferiu', () => {
    comPolitica('provisoria', () => {
      expect(() => conferirTabelas('2028-01')).toThrow(TabelaLegalAusenteError);
      expect(() => calcularINSS(3000, '2024-06')).toThrow(TabelaLegalAusenteError);
    });
  });
});

describe('divisor da hora, por data', () => {
  // Como sai do banco (parametros_fiscais), em qualquer ordem.
  const decreto = lerDivisores([
    { vigencia_inicio: '2024-01-01', valor_fixo: 220 },
    { vigencia_inicio: '2027-12-16', valor_fixo: '200.00' },
    { vigencia_inicio: '2026-12-16', valor_fixo: 210 },
  ]);

  it('sem linha no banco vale o Decreto 13.173/2026: 220, 210 em 16/12/2026 e 200 em 16/12/2027', () => {
    for (const vazio of [null, []]) {
      const lei = lerDivisores(vazio);
      expect(
        ['2025-06', '2026-12-15', '2026-12-16', '2027-01', '2027-12-15', '2027-12-16'].map((d) =>
          divisorDaHora(d, null, lei)
        )
      ).toEqual([220, 220, 210, 210, 210, 200]);
    }
    expect(divisorDaHora('2027-01', 180)).toBe(180);
    for (const vazio of [null, undefined, 0, '', 'x']) expect(divisorDaHora('2027-01', vazio)).toBe(210);
  });

  it('diz os divisores do mês com o início de cada um', () => {
    const lista = (c: string, jornada?: number) => divisoresDoMes(c, jornada, decreto).map((d) => `${d.de} ${d.horas}`);
    expect(lista('2026-11')).toEqual(['2024-01-01 220']);
    expect(lista('2026-12')).toEqual(['2024-01-01 220', '2026-12-16 210']);
    expect(lista('2027-01')).toEqual(['2026-12-16 210']);
    expect(lista('2026-12', 180)).toEqual([' 180']);
    expect(lista('2026-12', 215)).toEqual([' 215', '2026-12-16 210']);
  });

  it('horas sem o dia: vale o divisor mais favorável do mês', () => {
    expect(['2026-11', '2026-12', '2027-01'].map((c) => divisorSemDia(c, null, decreto))).toEqual([220, 210, 210]);
    expect(divisorSemDia('2027-01', 180, decreto)).toBe(180);
  });

  it('cadastro vazio ou que começa depois do mês nunca deixa a folha sem divisor', () => {
    const soFuturo = lerDivisores([{ vigencia_inicio: '2027-06-01', valor_fixo: 200 }]);
    for (const p of [[], soFuturo]) {
      expect(['2026-11', '2026-12', '2027-01'].map((c) => divisorSemDia(c, null, p))).toEqual([220, 210, 210]);
      expect(divisorDaHora('2026-12-10', null, p)).toBe(220);
    }
    expect(divisorDaHora('2027-06-01', null, soFuturo)).toBe(200);
    expect(divisorDaHora('2028-01', null, soFuturo)).toBe(200); // depois do cadastro, só o cadastro muda
  });

  it('com parâmetro, muda na data, em qualquer ordem de linhas', () => {
    expect(divisorDaHora('2026-12-15', null, decreto)).toBe(220);
    expect(divisorDaHora('2026-12-16', null, decreto)).toBe(210);
    expect(divisorDaHora('2027-01', null, decreto)).toBe(210);
    expect(divisorDaHora('2027-12-15', null, decreto)).toBe(210);
    expect(divisorDaHora('2027-12-16', null, decreto)).toBe(200);
    expect(divisorDaHora('2027-01', 220, decreto)).toBe(210); // vale o mais favorável ao empregado
    expect(divisorDaHora('2027-01', 180, decreto)).toBe(180);
  });

  it('mudança no meio do mês: a hora de cada dia vale o divisor do dia', () => {
    expect(pesoDaHora('2026-12-10', null, decreto)).toBe(1);
    // R$ 3.000, 10 h a 50% no dia 20/12: 3.000 ÷ 210 × 1,5 × 10 = 214,29.
    expect((3000 / 220) * 1.5 * 10 * pesoDaHora('2026-12-20', null, decreto)).toBeCloseTo(214.29, 2);
    expect(pesoDaHora('2027-01-20', null, decreto)).toBe(1); // o mês inteiro já é 210
    expect(pesoDaHora('2026-12-20', 180, decreto)).toBe(1); // jornada menor não muda
  });

  it('valor inválido no banco é erro, não 220 calado', () => {
    for (const ruim of [null, 0, -1, 221, 'x']) {
      expect(() => lerDivisores([{ vigencia_inicio: '2026-12-16', valor_fixo: ruim }])).toThrow(
        /Divisor da hora inválido/
      );
    }
  });
});

describe('jornada semanal, por data', () => {
  const linha = (vigencia_inicio: string, valor_fixo: number | null) => ({ vigencia_inicio, valor_fixo });

  it('sem linha no banco, 44 horas; com linha, muda na data', () => {
    expect(jornadaPadrao('2026-12-27', lerJornadas(null)).horas).toBe(44);
    // Como sai do banco se o contador responder 42.
    const regras = lerJornadas([linha('2027-02-01', 42), linha('1988-10-05', 44)]);
    expect(['2020-01-01', '2027-01-31', '2027-02-01'].map((d) => jornadaPadrao(d, regras).horas)).toEqual([44, 44, 42]);
    expect(regras).toHaveLength(2);
  });

  it('valor impossível é erro, não 44 calado', () => {
    for (const ruim of [45, 0, null]) {
      expect(() => lerJornadas([linha('2027-02-01', ruim)])).toThrow(/Jornada semanal inválida/);
    }
  });

  it('por extenso, no modelo de contrato', () => {
    expect([44, 42, 40, 30].map(jornadaPorExtenso)).toEqual([
      '44 (quarenta e quatro) horas semanais',
      '42 (quarenta e duas) horas semanais',
      '40 (quarenta) horas semanais',
      '30 (trinta) horas semanais',
    ]);
    expect(jornadaPorExtenso(37.5)).toBe('37,5 horas semanais');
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

  const ARQUIVOS = [...arquivos(join(RAIZ, 'src')), ...arquivos(join(RAIZ, 'supabase', 'functions'))].map((c) =>
    relative(RAIZ, c)
  );

  it('tela e Edge Functions não repetem os números', () => {
    const copias = ARQUIVOS.filter((c) => c !== FONTE && LITERAIS.test(readFileSync(join(RAIZ, c), 'utf8')));
    expect(copias, `Tabela legal copiada; importe de ${FONTE}`).toEqual([]);
  });

  it('nenhum cálculo de hora traz o divisor escrito no código', () => {
    const FIXO = /(salari\w*|jornada\w*|divisor\w*|horas\w*)\)?\s*(\/|=|\?\?|\|\||:)\s*(220|210|200)\b/i;
    const achados = ARQUIVOS.filter((c) => c !== FONTE && FIXO.test(readFileSync(join(RAIZ, c), 'utf8')));
    expect(achados, `Divisor da hora fixo; use divisorDaHora de ${FONTE}`).toEqual([]);
  });
});
