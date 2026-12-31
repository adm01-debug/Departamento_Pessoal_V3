<<<<<<< HEAD
/**
 * FONTE ÚNICA das tabelas legais da folha, por vigência.
 *
 * Tela (`src/calculators`) e Edge Functions leem daqui. Nenhum outro arquivo
 * repete estes números: `src/calculators/__tests__/fonte-unica-tabelas.test.ts`
 * reprova a cópia. Mora em `_shared/` porque a Edge não importa de `src/`, e
 * mudar aqui já republica as funções e a tela no mesmo merge.
 *
 * Regra de uso: o cálculo pede a tabela da COMPETÊNCIA da folha, nunca a de
 * hoje. Recalcular 12/2026 em janeiro usa 2026.
 *
 * Quando sair a portaria de 2027: ver `docs/agentes/tabelas-legais.md`.
 */

/** 'AAAA-MM' (competência) ou 'AAAA-MM-DD' (data). Número = ano inteiro: vale a tabela de dezembro. */
export type Referencia = string | number;

/**
 * CHAVE: o que fazer com competência cuja tabela ainda não foi publicada.
 *  - 'recusar': avisa e não calcula.
 *  - 'provisoria': calcula com a última tabela publicada, marca o resultado
 *    como provisório e a folha não fecha até ser recalculada.
 */
export type PoliticaSemTabela = 'recusar' | 'provisoria';
// Decisão do dono em 27/12/2026: provisória, com aviso na tela.
export const POLITICA_SEM_TABELA: PoliticaSemTabela = 'provisoria';

export interface Vigencia<T> {
  /** Primeiro dia de validade, 'AAAA-MM-DD'. */
  de: string;
  /** Último dia de validade (ou até onde a norma foi conferida). */
  ate: string;
  /** `null` = a norma deste período ainda não foi publicada. */
  valor: T | null;
  norma: string;
  link: string;
  /** Só quando `valor` é nulo: quando a norma costuma sair. */
  previsao?: string;
}

export interface Faixa {
  limite: number;
  aliquota: number;
}
export interface FaixaComDeducao extends Faixa {
  deducao: number;
}
export interface TabelaInss {
  faixas: Faixa[];
  teto: number;
}
export interface ReducaoIrrf {
  isentoAte: number;
  reduzAte: number;
  maximo: number;
  a: number;
  b: number;
}
export interface TabelaIrrf {
  faixas: FaixaComDeducao[];
  simplificado: number;
  dependente: number;
  /** Lei 15.270/2025; nulo antes de 2026. */
  reducao: ReducaoIrrf | null;
}
export interface TabelaSalarioFamilia {
  cota: number;
  limite: number;
}
export interface TabelaSeguroDesemprego {
  faixa1Limite: number;
  faixa1Mult: number;
  faixa2Limite: number;
  faixa2Base: number;
  faixa2Mult: number;
  teto: number;
}

const PLANALTO = 'https://www.planalto.gov.br/ccivil_03/';
const RECEITA = 'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/';
const SEM_PORTARIA = {
  norma: 'Portaria Interministerial MPS/MF de 2027, ainda não publicada',
  link: 'https://www.gov.br/previdencia/pt-br',
  // 2025: assinada em 10/01 e publicada em 13/01. 2026: 09/01 e 12/01.
  previsao: 'A portaria costuma sair entre 9 e 13 de janeiro',
};

export const SALARIO_MINIMO: Vigencia<number>[] = [
  {
    de: '2024-01-01',
    ate: '2024-12-31',
    valor: 1412.0,
    norma: 'Decreto nº 11.864, de 27/12/2023',
    link: `${PLANALTO}_ato2023-2026/2023/decreto/D11864.htm`,
  },
  {
    de: '2025-01-01',
    ate: '2025-12-31',
    valor: 1518.0,
    norma: 'Decreto nº 12.342, de 30/12/2024',
    link: `${PLANALTO}_ato2023-2026/2024/decreto/D12342.htm`,
  },
  {
    de: '2026-01-01',
    ate: '2026-12-31',
    valor: 1621.0,
    norma: 'Decreto nº 12.797, de 23/12/2025',
    link: `${PLANALTO}_ato2023-2026/2025/decreto/d12797.htm`,
  },
  {
    de: '2027-01-01',
    ate: '2027-12-31',
    valor: 1743.0,
    norma: 'Decreto nº 13.219, de 23/12/2026',
    link: `${PLANALTO}_ato2023-2026/2026/decreto/D13219.htm`,
  },
];

const PORTARIA_2025 = {
  norma: 'Portaria Interministerial MPS/MF nº 6, de 10/01/2025',
  link: 'https://www.gov.br/previdencia/pt-br/assuntos/rpps/legislacao-dos-rpps/2025/PortariaInterministerialMPSMFn6de10jan2025Revogada.pdf',
};
const PORTARIA_2026 = {
  norma: 'Portaria Interministerial MPS/MF nº 13, de 09/01/2026',
  link: 'https://www.normaslegais.com.br/legislacao/portaria-interministerial-mps-mf-13-2026.htm',
};

export const INSS: Vigencia<TabelaInss>[] = [
  {
    de: '2025-01-01',
    ate: '2025-12-31',
    valor: {
      faixas: [
        { limite: 1518.0, aliquota: 0.075 },
        { limite: 2793.88, aliquota: 0.09 },
        { limite: 4190.83, aliquota: 0.12 },
        { limite: 8157.41, aliquota: 0.14 },
      ],
      teto: 8157.41,
    },
    ...PORTARIA_2025,
  },
  {
    de: '2026-01-01',
    ate: '2026-12-31',
    valor: {
      faixas: [
        { limite: 1621.0, aliquota: 0.075 },
        { limite: 2902.84, aliquota: 0.09 },
        { limite: 4354.27, aliquota: 0.12 },
        { limite: 8475.55, aliquota: 0.14 },
      ],
      teto: 8475.55,
    },
    ...PORTARIA_2026,
  },
  { de: '2027-01-01', ate: '2027-12-31', valor: null, ...SEM_PORTARIA },
];

export const SALARIO_FAMILIA: Vigencia<TabelaSalarioFamilia>[] = [
  { de: '2025-01-01', ate: '2025-12-31', valor: { cota: 65.0, limite: 1906.04 }, ...PORTARIA_2025 },
  { de: '2026-01-01', ate: '2026-12-31', valor: { cota: 67.54, limite: 1980.38 }, ...PORTARIA_2026 },
  { de: '2027-01-01', ate: '2027-12-31', valor: null, ...SEM_PORTARIA },
];

const FAIXAS_IRRF_MAI_2025: FaixaComDeducao[] = [
  { limite: 2428.8, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
];

/** O IRRF não tem reajuste anual: só muda por lei. `ate` é até onde a lei foi conferida (27/12/2026). */
export const IRRF: Vigencia<TabelaIrrf>[] = [
  {
    de: '2025-01-01',
    ate: '2025-04-30',
    valor: {
      faixas: [
        { limite: 2259.2, aliquota: 0, deducao: 0 },
        { limite: 2826.65, aliquota: 0.075, deducao: 169.44 },
        { limite: 3751.05, aliquota: 0.15, deducao: 381.44 },
        { limite: 4664.68, aliquota: 0.225, deducao: 662.77 },
        { limite: Infinity, aliquota: 0.275, deducao: 896.0 },
      ],
      simplificado: 564.8,
      dependente: 189.59,
      reducao: null,
    },
    norma: 'Lei nº 14.848, de 01/05/2024',
    link: `${RECEITA}2025`,
  },
  {
    de: '2025-05-01',
    ate: '2025-12-31',
    valor: { faixas: FAIXAS_IRRF_MAI_2025, simplificado: 607.2, dependente: 189.59, reducao: null },
    norma: 'Lei nº 15.191, de 11/08/2025',
    link: `${RECEITA}2025`,
  },
  {
    de: '2026-01-01',
    ate: '2027-12-31',
    valor: {
      faixas: FAIXAS_IRRF_MAI_2025,
      simplificado: 607.2,
      dependente: 189.59,
      reducao: { isentoAte: 5000, reduzAte: 7350, maximo: 312.89, a: 978.62, b: 0.133145 },
    },
    norma: 'Lei nº 15.191/2025 (faixas) e Lei nº 15.270, de 26/11/2025 (redução)',
    link: `${RECEITA}2026`,
  },
];

/** PLR: tabela anual, tributação exclusiva na fonte (Lei nº 10.101/2000, art. 3º, §5º). */
export const PLR: Vigencia<FaixaComDeducao[]>[] = [
  {
    de: '2025-01-01',
    ate: '2025-04-30',
    valor: [
      { limite: 7640.8, aliquota: 0, deducao: 0 },
      { limite: 9922.28, aliquota: 0.075, deducao: 573.06 },
      { limite: 13167.0, aliquota: 0.15, deducao: 1317.23 },
      { limite: 16380.38, aliquota: 0.225, deducao: 2304.76 },
      { limite: Infinity, aliquota: 0.275, deducao: 3123.78 },
    ],
    norma: 'Receita Federal, Tributação de 2025 (PLR, janeiro a abril)',
    link: `${RECEITA}2025`,
  },
  {
    de: '2025-05-01',
    ate: '2027-12-31',
    valor: [
      { limite: 8214.4, aliquota: 0, deducao: 0 },
      { limite: 9922.28, aliquota: 0.075, deducao: 616.08 },
      { limite: 13167.0, aliquota: 0.15, deducao: 1360.25 },
      { limite: 16380.38, aliquota: 0.225, deducao: 2347.78 },
      { limite: Infinity, aliquota: 0.275, deducao: 3166.8 },
    ],
    norma: 'Receita Federal, Tributação de 2026 (PLR, a partir de maio de 2025)',
    link: `${RECEITA}2026`,
  },
];

/** Vira no dia 11 de janeiro (Resolução CODEFAT nº 957/2022), não no dia 1º. */
export const SEGURO_DESEMPREGO: Vigencia<TabelaSeguroDesemprego>[] = [
  {
    de: '2025-01-11',
    ate: '2026-01-10',
    valor: {
      faixa1Limite: 2138.76,
      faixa1Mult: 0.8,
      faixa2Limite: 3564.96,
      faixa2Base: 1711.01,
      faixa2Mult: 0.5,
      teto: 2424.11,
    },
    norma: 'Lei nº 7.998/1990 e Resolução CODEFAT nº 957/2022, valores de 2025 (MTE)',
    link: 'https://agenciagov.ebc.com.br/noticias/202501/seguro-desemprego-2025-atualizacao-das-faixas-e-valores-do-beneficio',
  },
  {
    de: '2026-01-11',
    ate: '2027-01-10',
    valor: {
      faixa1Limite: 2222.17,
      faixa1Mult: 0.8,
      faixa2Limite: 3703.99,
      faixa2Base: 1777.74,
      faixa2Mult: 0.5,
      teto: 2518.65,
    },
    norma: 'Lei nº 7.998/1990 e Resolução CODEFAT nº 957/2022, valores de 2026 (MTE)',
    link: 'https://agenciagov.ebc.com.br/noticias/202601/mte-reajusta-valores-do-beneficio-seguro-desemprego',
  },
  {
    de: '2027-01-11',
    ate: '2028-01-10',
    valor: null,
    norma: 'Comunicado do MTE para 2027, ainda não publicado',
    link: 'https://www.gov.br/trabalho-e-emprego/pt-br',
    previsao: 'Os valores costumam sair por volta de 11 de janeiro',
  },
];

// ───────────────────────────── Consulta ─────────────────────────────

/** 'INSS, salário-família e IRRF' */
const enumerar = (nomes: string[]) => nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');

/** Falta a tabela oficial da competência: o cálculo para aqui, nunca usa outra em silêncio. */
export class TabelaLegalAusenteError extends Error {
  readonly code = 'TABELA_LEGAL_AUSENTE';
  constructor(
    readonly tabelas: string[],
    readonly referencia: string,
    previsao?: string
  ) {
    super(
      `Cálculo não feito: falta a tabela oficial de ${enumerar(tabelas)} para ${mesAno(referencia)}.` +
        (previsao ? ` ${previsao}.` : '')
    );
    this.name = 'TabelaLegalAusenteError';
  }
}

/** Data de busca na vigência. Referência malformada é erro, nunca um ano padrão. */
export function dataDaReferencia(referencia: Referencia): string {
  const texto = typeof referencia === 'number' ? `${referencia}-12-31` : referencia;
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(texto);
  const mes = Number(m?.[2]);
  if (!m || !(mes >= 1 && mes <= 12)) throw new Error(`Competência inválida: ${texto}`);
  return `${m[1]}-${m[2]}-${m[3] ?? '01'}`;
}

function mesAno(data: string): string {
  return `${data.slice(5, 7)}/${data.slice(0, 4)}`;
}

let politica: PoliticaSemTabela = POLITICA_SEM_TABELA;

/** Só para teste: troca a chave; sem argumento, volta à do código. */
export function definirPoliticaParaTeste(outra: PoliticaSemTabela = POLITICA_SEM_TABELA): void {
  politica = outra;
}

/** Só para teste: roda `fn` com a outra opção da chave e volta. */
export function comPolitica<T>(outra: PoliticaSemTabela, fn: () => T): T {
  definirPoliticaParaTeste(outra);
  try {
    return fn();
  } finally {
    definirPoliticaParaTeste();
  }
}

export interface Consulta<T> {
  valor: T;
  /** `true` = tabela do período ainda não publicada; veio a última que existe. */
  provisoria: boolean;
  norma: string;
}

export function consultar<T>(vigencias: Vigencia<T>[], nome: string, referencia: Referencia): Consulta<T> {
  const data = dataDaReferencia(referencia);
  const i = vigencias.findIndex((v) => v.de <= data && data <= v.ate);
  const achada = vigencias[i];
  if (achada && achada.valor !== null) return { valor: achada.valor, provisoria: false, norma: achada.norma };
  const anterior = vigencias[i - 1];
  if (achada && politica === 'provisoria' && anterior && anterior.valor !== null) {
    return { valor: anterior.valor, provisoria: true, norma: anterior.norma };
  }
  throw new TabelaLegalAusenteError([nome], data, achada?.previsao);
}

export const tabelaInss = (r: Referencia) => consultar(INSS, 'INSS', r).valor;
export const tabelaIrrf = (r: Referencia) => consultar(IRRF, 'IRRF', r).valor;
export const tabelaPlr = (r: Referencia) => consultar(PLR, 'PLR', r).valor;
export const tabelaSalarioFamilia = (r: Referencia) => consultar(SALARIO_FAMILIA, 'salário-família', r).valor;
export const salarioMinimo = (r: Referencia) => consultar(SALARIO_MINIMO, 'salário mínimo', r).valor;

/**
 * Divisor da hora: quantas horas do mês dividem o salário para achar o valor da
 * hora. O cadastro da folha (`parametros_fiscais`, tipo 'divisor_hora') manda e
 * muda pela tela, com motivo; sem nenhuma linha lá, vale esta tabela.
 *
 * As liminares das ADIs 8041 e 8042 (STF, 12/11/2026) tratam de como distribuir
 * as 42 horas, não do divisor. O decreto é contestado na ADI 8051: se cair, basta
 * cadastrar outro divisor com a data.
 */
export interface DivisorPorData {
  /** Primeiro dia de validade, 'AAAA-MM-DD'. Vazio = jornada menor do cadastro da pessoa. */
  de: string;
  horas: number;
}

const DECRETO_13173 = 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/D13173.htm';
export const DIVISOR_HORA: Array<DivisorPorData & { norma: string; link: string }> = [
  {
    de: '1988-10-05',
    horas: 220,
    norma: 'Constituição, art. 7º, XIII (44 horas por semana), e CLT, art. 64',
    link: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm',
  },
  {
    de: '2026-12-16',
    horas: 210,
    norma: 'EC 141/2026, art. 6º, I (42 horas), e Decreto nº 13.173/2026, art. 5º, I',
    link: DECRETO_13173,
  },
  {
    de: '2027-12-16',
    horas: 200,
    norma: 'EC 141/2026, art. 6º, II (40 horas), e Decreto nº 13.173/2026, art. 5º, II',
    link: DECRETO_13173,
  },
];
const DIVISOR_MAXIMO = 220;

/** Linhas de `parametros_fiscais` → parâmetro do cálculo. Valor fora de 1 a 220 é erro. */
export function lerDivisores(
  linhas: Array<{ vigencia_inicio: string; valor_fixo: number | string | null }> | null
): DivisorPorData[] {
  return (linhas ?? []).map((l) => {
    const horas = Number(l.valor_fixo);
    if (!(horas > 0 && horas <= DIVISOR_MAXIMO)) {
      throw new Error(`Divisor da hora inválido a partir de ${l.vigencia_inicio}: ${l.valor_fixo}`);
    }
    return { de: l.vigencia_inicio.slice(0, 10), horas };
  });
}

/** Jornada menor no cadastro vence; maior, não: vale o mais favorável ao empregado (art. 5º, parágrafo único). */
function comCadastro(p: DivisorPorData, jornadaDoCadastro?: number | string | null): DivisorPorData {
  const cadastro = Number(jornadaDoCadastro);
  return Number.isFinite(cadastro) && cadastro > 0 && cadastro < p.horas ? { de: '', horas: cadastro } : p;
}

/** Datas que o cadastro não cobre (ou cadastro vazio) seguem a tabela legal: nunca falta divisor. */
function comLei(parametros: DivisorPorData[]): DivisorPorData[] {
  const ordenados = [...parametros].sort((a, b) => a.de.localeCompare(b.de));
  const primeiro = ordenados[0]?.de ?? '9999';
  return [...DIVISOR_HORA.filter((d) => d.de < primeiro), ...ordenados];
}

/** Divisor na data. */
export function divisorDaHora(
  referencia: Referencia,
  jornadaDoCadastro?: number | string | null,
  parametros: DivisorPorData[] = DIVISOR_HORA
): number {
  const data = dataDaReferencia(referencia);
  const regras = comLei(parametros);
  const vigente = regras.filter((p) => p.de <= data).at(-1) ?? regras[0];
  return comCadastro(vigente, jornadaDoCadastro).horas;
}

/**
 * Peso das horas de um dia quando o divisor muda no meio do mês. A folha usa o
 * divisor do dia 1º; hora de dia com divisor menor vale mais, na mesma proporção
 * (220 ÷ 210). Sem mudança no mês, é 1.
 */
export function pesoDaHora(
  dia: string,
  jornadaDoCadastro: number | string | null | undefined,
  parametros: DivisorPorData[]
): number {
  const doMes = divisorDaHora(dia.slice(0, 7), jornadaDoCadastro, parametros);
  return doMes / divisorDaHora(dia, jornadaDoCadastro, parametros);
}

/** Divisores usados no mês, com o início de cada um: a folha grava e a tela mostra. */
export function divisoresDoMes(
  competencia: Referencia,
  jornadaDoCadastro?: number | string | null,
  parametros: DivisorPorData[] = DIVISOR_HORA
): DivisorPorData[] {
  const mes = dataDaReferencia(competencia).slice(0, 7);
  const usados: DivisorPorData[] = [];
  comLei(parametros).forEach((p, i, lista) => {
    const proximo = lista[i + 1]?.de;
    if (p.de > `${mes}-31` || (proximo && proximo <= `${mes}-01`)) return;
    const { de, horas } = comCadastro(p, jornadaDoCadastro);
    if (!usados.some((u) => u.de === de && u.horas === horas)) usados.push({ de, horas });
  });
  return usados;
}

/**
 * Horas somadas, sem o dia de cada uma: vale o divisor do fim do mês, o mais
 * favorável ao empregado quando ele muda no meio (art. 5º, parágrafo único).
 */
export function divisorSemDia(
  competencia: Referencia,
  jornadaDoCadastro?: number | string | null,
  parametros: DivisorPorData[] = DIVISOR_HORA
): number {
  return Math.min(...divisoresDoMes(competencia, jornadaDoCadastro, parametros).map((d) => d.horas));
}

const POR_NOME = {
  'salário mínimo': SALARIO_MINIMO as Vigencia<unknown>[],
  INSS: INSS as Vigencia<unknown>[],
  'salário-família': SALARIO_FAMILIA as Vigencia<unknown>[],
  IRRF: IRRF as Vigencia<unknown>[],
};
export type NomeTabela = keyof typeof POR_NOME;
const DA_FOLHA: NomeTabela[] = ['salário mínimo', 'INSS', 'salário-família', 'IRRF'];

/**
 * Confere, ANTES de gravar qualquer coisa, se a competência pode ser calculada.
 * Lança `TabelaLegalAusenteError` com todas as que faltam; na política
 * provisória devolve os nomes das que estão valendo provisoriamente.
 */
export function conferirTabelas(referencia: Referencia, nomes: NomeTabela[] = DA_FOLHA): string[] {
  const provisorias: string[] = [];
  const faltam: string[] = [];
  const data = dataDaReferencia(referencia);
  for (const nome of nomes) {
    try {
      if (consultar(POR_NOME[nome], nome, data).provisoria) provisorias.push(nome);
    } catch (e) {
      if (!(e instanceof TabelaLegalAusenteError)) throw e;
      faltam.push(nome);
    }
  }
  if (faltam.length > 0) {
    const aguardada = POR_NOME[faltam[0] as NomeTabela].find((v) => v.valor === null && v.de <= data && data <= v.ate);
    throw new TabelaLegalAusenteError(faltam, data, aguardada?.previsao);
  }
  return provisorias;
}

/** Frase única do aviso de "provisório" na tela, no holerite e na recusa de fechamento. */
export function avisoProvisorio(tabelas: string[]): string {
  return (
    `PROVISÓRIO: calculado com a última tabela publicada de ${enumerar(tabelas)}. ` +
    'Será recalculado quando sair a tabela oficial.'
  );
}

/**
 * Jornada semanal da empresa, por data: o que o modelo de contrato e uma
 * jornada nova trazem escrito. O horário de cada pessoa no ponto vem da escala
 * e do departamento, não daqui. Manda `parametros_fiscais` (tipo
 * 'jornada_semanal'); sem linha, 44 horas.
 *
 * A EC 141/2026 fala em 42 horas desde 16/12/2026: muda por data, na tela de
 * Jornadas, quando o contador responder (27/12/2026).
 */
export interface JornadaPorData {
  /** Primeiro dia de validade, 'AAAA-MM-DD'. */
  de: string;
  horas: number;
}
export const JORNADA_PADRAO: JornadaPorData = { de: '1988-10-05', horas: 44 };

/** Linhas de `parametros_fiscais` → uma regra por data. Valor fora de 1 a 44 é erro. */
export function lerJornadas(
  linhas: Array<{ vigencia_inicio: string; valor_fixo: number | string | null }> | null
): JornadaPorData[] {
  const regras = (linhas ?? []).map((l) => {
    const horas = Number(l.valor_fixo);
    if (!(horas > 0 && horas <= JORNADA_PADRAO.horas)) {
      throw new Error(`Jornada semanal inválida a partir de ${l.vigencia_inicio}: ${l.valor_fixo}`);
    }
    return { de: l.vigencia_inicio.slice(0, 10), horas };
  });
  return [JORNADA_PADRAO, ...regras.filter((r) => r.de > JORNADA_PADRAO.de)].sort((a, b) => a.de.localeCompare(b.de));
}

export function jornadaPadrao(referencia: Referencia, regras: JornadaPorData[] = [JORNADA_PADRAO]): JornadaPorData {
  const data = dataDaReferencia(referencia);
  return regras.filter((r) => r.de <= data).at(-1) ?? JORNADA_PADRAO;
}
||||||| 451674af61
=======
/**
 * FONTE ÚNICA das tabelas legais da folha, por vigência.
 *
 * Tela (`src/calculators`) e Edge Functions leem daqui. Nenhum outro arquivo
 * repete estes números: `src/calculators/__tests__/fonte-unica-tabelas.test.ts`
 * reprova a cópia. Mora em `_shared/` porque a Edge não importa de `src/`, e
 * mudar aqui já republica as funções e a tela no mesmo merge.
 *
 * Regra de uso: o cálculo pede a tabela da COMPETÊNCIA da folha, nunca a de
 * hoje. Recalcular 12/2026 em janeiro usa 2026.
 *
 * Quando sair a portaria de 2027: ver `docs/agentes/tabelas-legais.md`.
 */

/** 'AAAA-MM' (competência) ou 'AAAA-MM-DD' (data). Número = ano inteiro: vale a tabela de dezembro. */
export type Referencia = string | number;

/**
 * CHAVE: o que fazer com competência cuja tabela ainda não foi publicada.
 *  - 'recusar': avisa e não calcula.
 *  - 'provisoria': calcula com a última tabela publicada, marca o resultado
 *    como provisório e a folha não fecha até ser recalculada.
 */
export type PoliticaSemTabela = 'recusar' | 'provisoria';
// Decisão do dono em 27/12/2026: provisória, com aviso na tela.
export const POLITICA_SEM_TABELA: PoliticaSemTabela = 'provisoria';

export interface Vigencia<T> {
  /** Primeiro dia de validade, 'AAAA-MM-DD'. */
  de: string;
  /** Último dia de validade (ou até onde a norma foi conferida). */
  ate: string;
  /** `null` = a norma deste período ainda não foi publicada. */
  valor: T | null;
  norma: string;
  link: string;
  /** Só quando `valor` é nulo: quando a norma costuma sair. */
  previsao?: string;
}

export interface Faixa {
  limite: number;
  aliquota: number;
}
export interface FaixaComDeducao extends Faixa {
  deducao: number;
}
export interface TabelaInss {
  faixas: Faixa[];
  teto: number;
}
export interface ReducaoIrrf {
  isentoAte: number;
  reduzAte: number;
  maximo: number;
  a: number;
  b: number;
}
export interface TabelaIrrf {
  faixas: FaixaComDeducao[];
  simplificado: number;
  dependente: number;
  /** Lei 15.270/2025; nulo antes de 2026. */
  reducao: ReducaoIrrf | null;
}
export interface TabelaSalarioFamilia {
  cota: number;
  limite: number;
}
export interface TabelaSeguroDesemprego {
  faixa1Limite: number;
  faixa1Mult: number;
  faixa2Limite: number;
  faixa2Base: number;
  faixa2Mult: number;
  teto: number;
}

const PLANALTO = 'https://www.planalto.gov.br/ccivil_03/';
const RECEITA = 'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/';
const SEM_PORTARIA = {
  norma: 'Portaria Interministerial MPS/MF de 2027, ainda não publicada',
  link: 'https://www.gov.br/previdencia/pt-br',
  // 2025: assinada em 10/01 e publicada em 13/01. 2026: 09/01 e 12/01.
  previsao: 'A portaria costuma sair entre 9 e 13 de janeiro',
};

export const SALARIO_MINIMO: Vigencia<number>[] = [
  {
    de: '2024-01-01',
    ate: '2024-12-31',
    valor: 1412.0,
    norma: 'Decreto nº 11.864, de 27/12/2023',
    link: `${PLANALTO}_ato2023-2026/2023/decreto/D11864.htm`,
  },
  {
    de: '2025-01-01',
    ate: '2025-12-31',
    valor: 1518.0,
    norma: 'Decreto nº 12.342, de 30/12/2024',
    link: `${PLANALTO}_ato2023-2026/2024/decreto/D12342.htm`,
  },
  {
    de: '2026-01-01',
    ate: '2026-12-31',
    valor: 1621.0,
    norma: 'Decreto nº 12.797, de 23/12/2025',
    link: `${PLANALTO}_ato2023-2026/2025/decreto/d12797.htm`,
  },
  {
    de: '2027-01-01',
    ate: '2027-12-31',
    valor: 1743.0,
    norma: 'Decreto nº 13.219, de 23/12/2026',
    link: `${PLANALTO}_ato2023-2026/2026/decreto/D13219.htm`,
  },
];

const PORTARIA_2025 = {
  norma: 'Portaria Interministerial MPS/MF nº 6, de 10/01/2025',
  link: 'https://www.gov.br/previdencia/pt-br/assuntos/rpps/legislacao-dos-rpps/2025/PortariaInterministerialMPSMFn6de10jan2025Revogada.pdf',
};
const PORTARIA_2026 = {
  norma: 'Portaria Interministerial MPS/MF nº 13, de 09/01/2026',
  link: 'https://www.normaslegais.com.br/legislacao/portaria-interministerial-mps-mf-13-2026.htm',
};

export const INSS: Vigencia<TabelaInss>[] = [
  {
    de: '2025-01-01',
    ate: '2025-12-31',
    valor: {
      faixas: [
        { limite: 1518.0, aliquota: 0.075 },
        { limite: 2793.88, aliquota: 0.09 },
        { limite: 4190.83, aliquota: 0.12 },
        { limite: 8157.41, aliquota: 0.14 },
      ],
      teto: 8157.41,
    },
    ...PORTARIA_2025,
  },
  {
    de: '2026-01-01',
    ate: '2026-12-31',
    valor: {
      faixas: [
        { limite: 1621.0, aliquota: 0.075 },
        { limite: 2902.84, aliquota: 0.09 },
        { limite: 4354.27, aliquota: 0.12 },
        { limite: 8475.55, aliquota: 0.14 },
      ],
      teto: 8475.55,
    },
    ...PORTARIA_2026,
  },
  { de: '2027-01-01', ate: '2027-12-31', valor: null, ...SEM_PORTARIA },
];

export const SALARIO_FAMILIA: Vigencia<TabelaSalarioFamilia>[] = [
  { de: '2025-01-01', ate: '2025-12-31', valor: { cota: 65.0, limite: 1906.04 }, ...PORTARIA_2025 },
  { de: '2026-01-01', ate: '2026-12-31', valor: { cota: 67.54, limite: 1980.38 }, ...PORTARIA_2026 },
  { de: '2027-01-01', ate: '2027-12-31', valor: null, ...SEM_PORTARIA },
];

const FAIXAS_IRRF_MAI_2025: FaixaComDeducao[] = [
  { limite: 2428.8, aliquota: 0, deducao: 0 },
  { limite: 2826.65, aliquota: 0.075, deducao: 182.16 },
  { limite: 3751.05, aliquota: 0.15, deducao: 394.16 },
  { limite: 4664.68, aliquota: 0.225, deducao: 675.49 },
  { limite: Infinity, aliquota: 0.275, deducao: 908.73 },
];

/** O IRRF não tem reajuste anual: só muda por lei. `ate` é até onde a lei foi conferida (27/12/2026). */
export const IRRF: Vigencia<TabelaIrrf>[] = [
  {
    de: '2025-01-01',
    ate: '2025-04-30',
    valor: {
      faixas: [
        { limite: 2259.2, aliquota: 0, deducao: 0 },
        { limite: 2826.65, aliquota: 0.075, deducao: 169.44 },
        { limite: 3751.05, aliquota: 0.15, deducao: 381.44 },
        { limite: 4664.68, aliquota: 0.225, deducao: 662.77 },
        { limite: Infinity, aliquota: 0.275, deducao: 896.0 },
      ],
      simplificado: 564.8,
      dependente: 189.59,
      reducao: null,
    },
    norma: 'Lei nº 14.848, de 01/05/2024',
    link: `${RECEITA}2025`,
  },
  {
    de: '2025-05-01',
    ate: '2025-12-31',
    valor: { faixas: FAIXAS_IRRF_MAI_2025, simplificado: 607.2, dependente: 189.59, reducao: null },
    norma: 'Lei nº 15.191, de 11/08/2025',
    link: `${RECEITA}2025`,
  },
  {
    de: '2026-01-01',
    ate: '2027-12-31',
    valor: {
      faixas: FAIXAS_IRRF_MAI_2025,
      simplificado: 607.2,
      dependente: 189.59,
      reducao: { isentoAte: 5000, reduzAte: 7350, maximo: 312.89, a: 978.62, b: 0.133145 },
    },
    norma: 'Lei nº 15.191/2025 (faixas) e Lei nº 15.270, de 26/11/2025 (redução)',
    link: `${RECEITA}2026`,
  },
];

/** PLR: tabela anual, tributação exclusiva na fonte (Lei nº 10.101/2000, art. 3º, §5º). */
export const PLR: Vigencia<FaixaComDeducao[]>[] = [
  {
    de: '2025-01-01',
    ate: '2025-04-30',
    valor: [
      { limite: 7640.8, aliquota: 0, deducao: 0 },
      { limite: 9922.28, aliquota: 0.075, deducao: 573.06 },
      { limite: 13167.0, aliquota: 0.15, deducao: 1317.23 },
      { limite: 16380.38, aliquota: 0.225, deducao: 2304.76 },
      { limite: Infinity, aliquota: 0.275, deducao: 3123.78 },
    ],
    norma: 'Receita Federal, Tributação de 2025 (PLR, janeiro a abril)',
    link: `${RECEITA}2025`,
  },
  {
    de: '2025-05-01',
    ate: '2027-12-31',
    valor: [
      { limite: 8214.4, aliquota: 0, deducao: 0 },
      { limite: 9922.28, aliquota: 0.075, deducao: 616.08 },
      { limite: 13167.0, aliquota: 0.15, deducao: 1360.25 },
      { limite: 16380.38, aliquota: 0.225, deducao: 2347.78 },
      { limite: Infinity, aliquota: 0.275, deducao: 3166.8 },
    ],
    norma: 'Receita Federal, Tributação de 2026 (PLR, a partir de maio de 2025)',
    link: `${RECEITA}2026`,
  },
];

/** Vira no dia 11 de janeiro (Resolução CODEFAT nº 957/2022), não no dia 1º. */
export const SEGURO_DESEMPREGO: Vigencia<TabelaSeguroDesemprego>[] = [
  {
    de: '2025-01-11',
    ate: '2026-01-10',
    valor: {
      faixa1Limite: 2138.76,
      faixa1Mult: 0.8,
      faixa2Limite: 3564.96,
      faixa2Base: 1711.01,
      faixa2Mult: 0.5,
      teto: 2424.11,
    },
    norma: 'Lei nº 7.998/1990 e Resolução CODEFAT nº 957/2022, valores de 2025 (MTE)',
    link: 'https://agenciagov.ebc.com.br/noticias/202501/seguro-desemprego-2025-atualizacao-das-faixas-e-valores-do-beneficio',
  },
  {
    de: '2026-01-11',
    ate: '2027-01-10',
    valor: {
      faixa1Limite: 2222.17,
      faixa1Mult: 0.8,
      faixa2Limite: 3703.99,
      faixa2Base: 1777.74,
      faixa2Mult: 0.5,
      teto: 2518.65,
    },
    norma: 'Lei nº 7.998/1990 e Resolução CODEFAT nº 957/2022, valores de 2026 (MTE)',
    link: 'https://agenciagov.ebc.com.br/noticias/202601/mte-reajusta-valores-do-beneficio-seguro-desemprego',
  },
  {
    de: '2027-01-11',
    ate: '2028-01-10',
    valor: null,
    norma: 'Comunicado do MTE para 2027, ainda não publicado',
    link: 'https://www.gov.br/trabalho-e-emprego/pt-br',
    previsao: 'Os valores costumam sair por volta de 11 de janeiro',
  },
];

// ───────────────────────────── Consulta ─────────────────────────────

/** 'INSS, salário-família e IRRF' */
const enumerar = (nomes: string[]) => nomes.join(', ').replace(/, ([^,]*)$/, ' e $1');

/** Falta a tabela oficial da competência: o cálculo para aqui, nunca usa outra em silêncio. */
export class TabelaLegalAusenteError extends Error {
  readonly code = 'TABELA_LEGAL_AUSENTE';
  constructor(
    readonly tabelas: string[],
    readonly referencia: string,
    previsao?: string
  ) {
    super(
      `Cálculo não feito: falta a tabela oficial de ${enumerar(tabelas)} para ${mesAno(referencia)}.` +
        (previsao ? ` ${previsao}.` : '')
    );
    this.name = 'TabelaLegalAusenteError';
  }
}

/** Data de busca na vigência. Referência malformada é erro, nunca um ano padrão. */
export function dataDaReferencia(referencia: Referencia): string {
  const texto = typeof referencia === 'number' ? `${referencia}-12-31` : referencia;
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?/.exec(texto);
  const mes = Number(m?.[2]);
  if (!m || !(mes >= 1 && mes <= 12)) throw new Error(`Competência inválida: ${texto}`);
  return `${m[1]}-${m[2]}-${m[3] ?? '01'}`;
}

function mesAno(data: string): string {
  return `${data.slice(5, 7)}/${data.slice(0, 4)}`;
}

let politica: PoliticaSemTabela = POLITICA_SEM_TABELA;

/** Só para teste: troca a chave; sem argumento, volta à do código. */
export function definirPoliticaParaTeste(outra: PoliticaSemTabela = POLITICA_SEM_TABELA): void {
  politica = outra;
}

/** Só para teste: roda `fn` com a outra opção da chave e volta. */
export function comPolitica<T>(outra: PoliticaSemTabela, fn: () => T): T {
  definirPoliticaParaTeste(outra);
  try {
    return fn();
  } finally {
    definirPoliticaParaTeste();
  }
}

export interface Consulta<T> {
  valor: T;
  /** `true` = tabela do período ainda não publicada; veio a última que existe. */
  provisoria: boolean;
  norma: string;
}

export function consultar<T>(vigencias: Vigencia<T>[], nome: string, referencia: Referencia): Consulta<T> {
  const data = dataDaReferencia(referencia);
  const i = vigencias.findIndex((v) => v.de <= data && data <= v.ate);
  const achada = vigencias[i];
  if (achada && achada.valor !== null) return { valor: achada.valor, provisoria: false, norma: achada.norma };
  const anterior = vigencias[i - 1];
  if (achada && politica === 'provisoria' && anterior && anterior.valor !== null) {
    return { valor: anterior.valor, provisoria: true, norma: anterior.norma };
  }
  throw new TabelaLegalAusenteError([nome], data, achada?.previsao);
}

export const tabelaInss = (r: Referencia) => consultar(INSS, 'INSS', r).valor;
export const tabelaIrrf = (r: Referencia) => consultar(IRRF, 'IRRF', r).valor;
export const tabelaPlr = (r: Referencia) => consultar(PLR, 'PLR', r).valor;
export const tabelaSalarioFamilia = (r: Referencia) => consultar(SALARIO_FAMILIA, 'salário-família', r).valor;
export const salarioMinimo = (r: Referencia) => consultar(SALARIO_MINIMO, 'salário mínimo', r).valor;

/**
 * Divisor da hora: quantas horas do mês dividem o salário para achar o valor da
 * hora. O cadastro da folha (`parametros_fiscais`, tipo 'divisor_hora') manda e
 * muda pela tela, com motivo; sem nenhuma linha lá, vale esta tabela.
 *
 * As liminares das ADIs 8041 e 8042 (STF, 12/11/2026) tratam de como distribuir
 * as 42 horas, não do divisor. O decreto é contestado na ADI 8051: se cair, basta
 * cadastrar outro divisor com a data.
 */
export interface DivisorPorData {
  /** Primeiro dia de validade, 'AAAA-MM-DD'. Vazio = jornada menor do cadastro da pessoa. */
  de: string;
  horas: number;
}

const DECRETO_13173 = 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/D13173.htm';
export const DIVISOR_HORA: Array<DivisorPorData & { norma: string; link: string }> = [
  {
    de: '1988-10-05',
    horas: 220,
    norma: 'Constituição, art. 7º, XIII (44 horas por semana), e CLT, art. 64',
    link: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452.htm',
  },
  {
    de: '2026-12-16',
    horas: 210,
    norma: 'EC 141/2026, art. 6º, I (42 horas), e Decreto nº 13.173/2026, art. 5º, I',
    link: DECRETO_13173,
  },
  {
    de: '2027-12-16',
    horas: 200,
    norma: 'EC 141/2026, art. 6º, II (40 horas), e Decreto nº 13.173/2026, art. 5º, II',
    link: DECRETO_13173,
  },
];
const DIVISOR_MAXIMO = 220;

/** Linhas de `parametros_fiscais` → parâmetro do cálculo. Valor fora de 1 a 220 é erro. */
export function lerDivisores(
  linhas: Array<{ vigencia_inicio: string; valor_fixo: number | string | null }> | null
): DivisorPorData[] {
  return (linhas ?? []).map((l) => {
    const horas = Number(l.valor_fixo);
    if (!(horas > 0 && horas <= DIVISOR_MAXIMO)) {
      throw new Error(`Divisor da hora inválido a partir de ${l.vigencia_inicio}: ${l.valor_fixo}`);
    }
    return { de: l.vigencia_inicio.slice(0, 10), horas };
  });
}

/** Jornada menor no cadastro vence; maior, não: vale o mais favorável ao empregado (art. 5º, parágrafo único). */
function comCadastro(p: DivisorPorData, jornadaDoCadastro?: number | string | null): DivisorPorData {
  const cadastro = Number(jornadaDoCadastro);
  return Number.isFinite(cadastro) && cadastro > 0 && cadastro < p.horas ? { de: '', horas: cadastro } : p;
}

/** Datas que o cadastro não cobre (ou cadastro vazio) seguem a tabela legal: nunca falta divisor. */
function comLei(parametros: DivisorPorData[]): DivisorPorData[] {
  const ordenados = [...parametros].sort((a, b) => a.de.localeCompare(b.de));
  const primeiro = ordenados[0]?.de ?? '9999';
  return [...DIVISOR_HORA.filter((d) => d.de < primeiro), ...ordenados];
}

/** Divisor na data. */
export function divisorDaHora(
  referencia: Referencia,
  jornadaDoCadastro?: number | string | null,
  parametros: DivisorPorData[] = DIVISOR_HORA
): number {
  const data = dataDaReferencia(referencia);
  const regras = comLei(parametros);
  const vigente = regras.filter((p) => p.de <= data).at(-1) ?? regras[0];
  return comCadastro(vigente, jornadaDoCadastro).horas;
}

/**
 * Peso das horas de um dia quando o divisor muda no meio do mês. A folha usa o
 * divisor do dia 1º; hora de dia com divisor menor vale mais, na mesma proporção
 * (220 ÷ 210). Sem mudança no mês, é 1.
 */
export function pesoDaHora(
  dia: string,
  jornadaDoCadastro: number | string | null | undefined,
  parametros: DivisorPorData[]
): number {
  const doMes = divisorDaHora(dia.slice(0, 7), jornadaDoCadastro, parametros);
  return doMes / divisorDaHora(dia, jornadaDoCadastro, parametros);
}

/** Divisores usados no mês, com o início de cada um: a folha grava e a tela mostra. */
export function divisoresDoMes(
  competencia: Referencia,
  jornadaDoCadastro?: number | string | null,
  parametros: DivisorPorData[] = DIVISOR_HORA
): DivisorPorData[] {
  const mes = dataDaReferencia(competencia).slice(0, 7);
  const usados: DivisorPorData[] = [];
  comLei(parametros).forEach((p, i, lista) => {
    const proximo = lista[i + 1]?.de;
    if (p.de > `${mes}-31` || (proximo && proximo <= `${mes}-01`)) return;
    const { de, horas } = comCadastro(p, jornadaDoCadastro);
    if (!usados.some((u) => u.de === de && u.horas === horas)) usados.push({ de, horas });
  });
  return usados;
}

/**
 * Horas somadas, sem o dia de cada uma: vale o divisor do fim do mês, o mais
 * favorável ao empregado quando ele muda no meio (art. 5º, parágrafo único).
 */
export function divisorSemDia(
  competencia: Referencia,
  jornadaDoCadastro?: number | string | null,
  parametros: DivisorPorData[] = DIVISOR_HORA
): number {
  return Math.min(...divisoresDoMes(competencia, jornadaDoCadastro, parametros).map((d) => d.horas));
}

/**
 * CHAVE: tirar a dobra das férias vencidas (CLT, art. 137) da base de INSS e FGTS.
 * DESLIGADA: hoje a dobra entra, como sempre entrou. A Lei 8.212/1991, art. 28, §9º,
 * "d", e a Lei 8.036/1990, art. 15, §6º, a excluem; espera o contador confirmar
 * (27/12/2026). Ligar = trocar para `true`; recibo e folha mudam juntos.
 */
export const DOBRA_FORA_DO_INSS: boolean = false;
let dobraFora = DOBRA_FORA_DO_INSS;
export const dobraForaDoInss = (): boolean => dobraFora;
/** Só para teste; sem argumento, volta à do código. */
export function definirDobraParaTeste(fora: boolean = DOBRA_FORA_DO_INSS): void {
  dobraFora = fora;
}

/**
 * Jornada semanal da empresa, por data: o que o modelo de contrato e uma jornada nova
 * trazem escrito. O horário de cada pessoa no ponto vem da escala e do departamento,
 * não daqui. Manda `parametros_fiscais` (tipo 'jornada_semanal'); sem linha, 44 horas.
 *
 * A EC 141/2026 fala em 42 horas desde 16/12/2026: muda por data, na tela de Jornadas,
 * quando o contador responder (27/12/2026).
 */
export interface JornadaPorData {
  /** Primeiro dia de validade, 'AAAA-MM-DD'. */
  de: string;
  horas: number;
}
export const JORNADA_PADRAO: JornadaPorData = { de: '1988-10-05', horas: 44 };

/** Linhas de `parametros_fiscais` → uma regra por data. Valor fora de 1 a 44 é erro. */
export function lerJornadas(
  linhas: Array<{ vigencia_inicio: string; valor_fixo: number | string | null }> | null
): JornadaPorData[] {
  const regras = (linhas ?? []).map((l) => {
    const horas = Number(l.valor_fixo);
    if (!(horas > 0 && horas <= JORNADA_PADRAO.horas)) {
      throw new Error(`Jornada semanal inválida a partir de ${l.vigencia_inicio}: ${l.valor_fixo}`);
    }
    return { de: l.vigencia_inicio.slice(0, 10), horas };
  });
  return [JORNADA_PADRAO, ...regras.filter((r) => r.de > JORNADA_PADRAO.de)].sort((a, b) => a.de.localeCompare(b.de));
}

export function jornadaPadrao(referencia: Referencia, regras: JornadaPorData[] = [JORNADA_PADRAO]): JornadaPorData {
  const data = dataDaReferencia(referencia);
  return regras.filter((r) => r.de <= data).at(-1) ?? JORNADA_PADRAO;
}

const POR_NOME = {
  'salário mínimo': SALARIO_MINIMO as Vigencia<unknown>[],
  INSS: INSS as Vigencia<unknown>[],
  'salário-família': SALARIO_FAMILIA as Vigencia<unknown>[],
  IRRF: IRRF as Vigencia<unknown>[],
};
export type NomeTabela = keyof typeof POR_NOME;
const DA_FOLHA: NomeTabela[] = ['salário mínimo', 'INSS', 'salário-família', 'IRRF'];

/**
 * Confere, ANTES de gravar qualquer coisa, se a competência pode ser calculada.
 * Lança `TabelaLegalAusenteError` com todas as que faltam; na política
 * provisória devolve os nomes das que estão valendo provisoriamente.
 */
export function conferirTabelas(referencia: Referencia, nomes: NomeTabela[] = DA_FOLHA): string[] {
  const provisorias: string[] = [];
  const faltam: string[] = [];
  const data = dataDaReferencia(referencia);
  for (const nome of nomes) {
    try {
      if (consultar(POR_NOME[nome], nome, data).provisoria) provisorias.push(nome);
    } catch (e) {
      if (!(e instanceof TabelaLegalAusenteError)) throw e;
      faltam.push(nome);
    }
  }
  if (faltam.length > 0) {
    const aguardada = POR_NOME[faltam[0] as NomeTabela].find((v) => v.valor === null && v.de <= data && data <= v.ate);
    throw new TabelaLegalAusenteError(faltam, data, aguardada?.previsao);
  }
  return provisorias;
}

/** Frase única do aviso de "provisório" na tela, no holerite e na recusa de fechamento. */
export function avisoProvisorio(tabelas: string[]): string {
  return (
    `PROVISÓRIO: calculado com a última tabela publicada de ${enumerar(tabelas)}. ` +
    'Será recalculado quando sair a tabela oficial.'
  );
}
>>>>>>> origin/claude/feat-lote3-261229-1055
