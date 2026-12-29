/**
 * ============================================================================
 * CATRACA DE ESTILO — módulo puro (E148 + E149).
 *
 * Por que aqui e não no `verificar-tipografia.mjs`: aquele arquivo executa e
 * chama `process.exit` ao ser importado. Este módulo exporta `contarEstilo` e
 * não tem efeito colateral ao importar, então dá para testar com `node --test`.
 *
 * Regras (todas sobre `src/**` .ts/.tsx, sem testes e sem mocks):
 *   minusculo     text-[Npx] com N < 12                     (E148)
 *   fonte-grafico fontSize < 12 fora de arquivo de PDF      (E148)
 *   solto         qualquer outro text-[Npx] / text-[Nrem]   (E148)
 *   grande        text-3xl ou maior em tela interna         (E148)
 *   cor-tailwind  bg-emerald-500, text-slate-400…           (E149)
 *   cor-hex       #abc / #aabbcc                            (E149)
 *   cor-rgb       rgb( / rgba(                              (E149)
 *   texto-branco  text-white                                (E149)
 *
 * Teto por arquivo em `scripts/.estilo-baseline.json`. Arquivo fora da lista
 * tem teto 0. Contagem acima do teto = erro; abaixo = aviso de redução.
 * ============================================================================
 */

/** @typedef {{ min?: number, max?: number, pad?: number }} Numero */

const CORES_TAILWIND =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const UTIL_COR = 'bg|text|border|from|to|via|ring|fill|stroke|divide|shadow|outline|accent';

export const REGRAS = {
  minusculo: {
    descricao: 'text-[Npx] com N menor que 12',
    re: () => /text-\[(\d+(?:\.\d+)?)px\]/g,
    aceita: (m) => Number(m[1]) < 12,
  },
  'fonte-grafico': {
    descricao: 'fontSize menor que 12 fora de arquivo de PDF',
    re: () => /fontSize\s*[:=]\s*['"`]?(\d+(?:\.\d+)?)/g,
    aceita: (m, caminho) => Number(m[1]) < 12 && !/pdf/i.test(caminho),
  },
  solto: {
    descricao: 'texto com tamanho fora da escala (text-[Npx] ou text-[Nrem])',
    re: () => /text-\[(\d+(?:\.\d+)?)(px|rem|em)\]/g,
    aceita: (m) => {
      const n = Number(m[1]);
      return m[2] === 'px' ? n >= 12 : true;
    },
  },
  grande: {
    descricao: 'text-3xl ou maior em tela interna',
    re: () => /text-(3xl|4xl|5xl|6xl|7xl|8xl|9xl)\b/g,
    aceita: (m, caminho) =>
      !/\/(LoginPage|DesignSystemPage)\.tsx$/.test(caminho) &&
      !/Assinatura|Verificacao|Verificar|Assinar/.test(caminho),
  },
  'cor-tailwind': {
    descricao: 'classe de cor crua do Tailwind',
    re: () => new RegExp(`\\b(?:${UTIL_COR})-(?:${CORES_TAILWIND})-\\d{2,3}\\b`, 'g'),
    aceita: () => true,
  },
  'cor-hex': {
    descricao: 'cor hexadecimal crua',
    re: () => /#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g,
    aceita: () => true,
  },
  'cor-rgb': {
    descricao: 'cor rgb()/rgba() crua',
    re: () => /\brgba?\(\s*\d/g,
    aceita: () => true,
  },
  'texto-branco': {
    descricao: 'text-white (use o token de cor de texto)',
    re: () => /\btext-white\b/g,
    aceita: () => true,
  },
};

/**
 * Arquivos isentos, com o motivo. Recebem teto `Infinity`.
 * @type {Array<[RegExp, string]>}
 */
export const ISENCOES = [
  [/pdf/i, 'gerador de PDF: a folha não usa o CSS da aplicação'],
  [/^src\/services\/contratacaoService\.ts$/, 'HTML de e-mail transacional'],
  [/^src\/main\.tsx$/, 'tela de boot, antes do CSS carregar'],
  [/paleta/i, 'arquivo da paleta única (E055), que declara as cores por definição'],
];

/** Comentário de linha inteira não conta (`//`, `*`, `/*`). */
const soComentario = (linha) => /^\s*(\/\/|\*|\/\*)/.test(linha);

/**
 * Conta as ocorrências de cada regra num texto, por arquivo.
 * Função pura: mesmo texto e caminho, mesmo resultado, sem tocar o disco.
 *
 * @param {string} texto    conteúdo do arquivo
 * @param {string} caminho  caminho relativo à raiz (usa `/`)
 * @returns {Record<string, number>} `{ regra: quantidade }` — só regras com > 0
 */
export function contarEstilo(texto, caminho = '') {
  const resultado = {};
  const isento = ISENCOES.some(([re]) => re.test(caminho));

  const linhas = texto.split(/\r?\n/);
  for (const [nome, regra] of Object.entries(REGRAS)) {
    let qtd = 0;
    for (const linha of linhas) {
      if (soComentario(linha)) continue;
      const re = regra.re();
      let m;
      while ((m = re.exec(linha)) !== null) {
        if (isento || regra.aceita(m, caminho)) qtd += 1;
      }
    }
    if (qtd > 0) resultado[nome] = qtd;
  }
  return resultado;
}

/** Um arquivo de `src/` entra na conta quando é código-fonte e não é teste/mock. */
export function arquivoValeParaCatraca(caminho) {
  if (!/^src\/.+\.(ts|tsx)$/.test(caminho)) return false;
  if (/(^|\/)__tests__\//.test(caminho)) return false;
  if (/\.(test|spec)\.(ts|tsx)$/.test(caminho)) return false;
  if (/(^|\/)(mocks?|__mocks__)\//.test(caminho)) return false;
  return true;
}

/**
 * Compara as contagens atuais com os tetos.
 *
 * @param {Record<string, Record<string, number>>} atuais  `{ arquivo: { regra: n } }`
 * @param {Record<string, Record<string, number>>} tetos   mesmo formato
 * @returns {{ falhas: Array<object>, reducoes: Array<object>, novos: number }}
 */
export function compararComTetos(atuais, tetos) {
  const falhas = [];
  const reducoes = [];
  let novos = 0;

  for (const [arquivo, regras] of Object.entries(atuais)) {
    const tetoArquivo = tetos[arquivo] ?? {};
    if (!(arquivo in tetos)) novos += 1;
    for (const [regra, atual] of Object.entries(regras)) {
      const teto = tetoArquivo[regra];
      if (teto === undefined) {
        falhas.push({ arquivo, regra, teto: 0, atual, motivo: 'regra sem teto (arquivo novo ou regra nova)' });
      } else if (atual > teto) {
        falhas.push({ arquivo, regra, teto, atual, motivo: 'acima do teto' });
      } else if (atual < teto) {
        reducoes.push({ arquivo, regra, teto, atual });
      }
    }
  }
  return { falhas, reducoes, novos };
}

/** Mensagem de erro única, no formato que o verificador já usa (`x arquivo: …`). */
export function descreverFalha({ arquivo, regra, teto, atual, motivo }) {
  const descricao = REGRAS[regra]?.descricao ?? regra;
  return `${arquivo} — regra "${regra}" (${descricao}): teto ${teto}, atual ${atual} — ${motivo}.`;
}
