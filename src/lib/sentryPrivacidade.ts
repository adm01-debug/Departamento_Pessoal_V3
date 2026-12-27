/**
 * Privacidade e teto de volume do que vai para o Sentry (serviço externo).
 *
 * Decisão do dono em 25/12/2026: o monitoramento de erros usa o Sentry online
 * (organização `promobrindes`, dados na Europa). Regra da casa: nenhuma
 * informação de pessoa sai do sistema — só o erro técnico. Este produto mostra CPF,
 * salário e dados bancários: este módulo é a última barreira antes do envio.
 *
 * Limite conhecido: a máscara reconhece FORMATO (e-mail, CPF, telefone, token,
 * valor de chave do Postgres). Nome de pessoa em texto livre não tem formato e
 * não é reconhecido — por isso mensagem de erro não deve carregar nome.
 * Número de 10 ou 11 dígitos é tratado como telefone/CPF mesmo quando é só um
 * código: errar para o lado de esconder é o comportamento desejado.
 */

const PADROES: Array<[RegExp, string]> = [
  // Link público: o código no endereço dá acesso ao documento ou à página.
  [
    /(\/(?:assinar-contrato|ciencia-medida|verificar-ciencia|verificar-contrato|aprovacao|aprovar|revista-publica|r)\/)[^\s/?#"')\]]+/g,
    '$1[codigo]',
  ],
  // Detalhe do Postgres com a linha inteira: `Failing row contains (…).`
  [/Failing row contains \([\s\S]*\)/g, 'Failing row contains ([valor])'],
  // Nome de arquivo no Storage costuma levar nome de cliente ou de pessoa.
  [
    /(\/storage\/v1\/(?:object|render\/image)\/(?:(?:upload\/sign|sign|public|authenticated)\/)?[^/\s?#]+\/)[^\s?#"')]+/g,
    '$1[arquivo]',
  ],
  // Token JWT (sessão do Supabase) — nunca pode sair.
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[token]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  // Detalhe de erro do Postgres: `Key (nome)=(Maria da Silva) already exists`.
  // O valor entre parênteses é dado de cadastro, qualquer que seja a coluna.
  [/\)=\([^)]{1,200}\)/g, ')=([valor])'],
  // CPF com ou sem pontuação.
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[cpf]'],
  // Telefone com o código do país colado no DDD (`+5511987654321`): o padrão
  // geral abaixo exige uma fronteira antes do DDD, que não existe neste formato.
  [/\+?\b55[\s.-]?\(?[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, '[telefone]'],
  // Telefone brasileiro: +55, DDD e 8 ou 9 dígitos.
  [/(?:\+?55\s?)?\(?\b[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, '[telefone]'],
];

/** Troca e-mail, CPF, telefone, token e valor de chave do Postgres por marcadores. */
export function mascararTexto(texto: string): string {
  let saida = texto;
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida;
}

const PROFUNDIDADE_MAXIMA = 6;

/**
 * Aplica `mascararTexto` em todo texto de um valor qualquer. Abaixo da
 * profundidade máxima o conteúdo é cortado em vez de sair sem máscara.
 */
export function mascararValor(valor: unknown, profundidade = 0): unknown {
  if (typeof valor === 'string') return mascararTexto(valor);
  if (valor === null || typeof valor !== 'object') return valor;
  if (profundidade >= PROFUNDIDADE_MAXIMA) return '[cortado]';
  if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1));
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    saida[chave] = mascararValor(item, profundidade + 1);
  }
  return saida;
}

/**
 * Tira a query string e o fragmento de um endereço. As chamadas ao banco levam
 * o filtro na query (`?nome=ilike.*maria*`), e nome não tem formato para a
 * máscara reconhecer: o trecho inteiro sai.
 */
export function semQueryString(url: string): string {
  const corte = url.search(/[?#]/);
  return corte === -1 ? url : url.slice(0, corte);
}

/** Atributos de span que carregam só a query string ou o fragmento. */
const ATRIBUTOS_DESCARTADOS = /(^|\.)(query|fragment|referer)$/;
/** Atributos de span que carregam um endereço. */
const ATRIBUTOS_DE_ENDERECO = /(^|\.)(url|full|target|route|path|name|description)$|url/i;

/**
 * Limpa um span de desempenho antes do envio: tira a query string do nome e dos
 * atributos de endereço e passa a máscara no resto. Spans não passam pelo
 * `beforeSend` dos erros, então precisam de limpeza própria.
 */
export function limparSpan<T extends { name: string; attributes: Record<string, unknown> }>(span: T): T {
  // Span de clique leva o rótulo do elemento, que pode ter nome de pessoa.
  span.name = mascararTexto(semTextoDeTela(span.name).replace(/[?#]\S*/g, ''));
  const atributos: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(span.attributes ?? {})) {
    // Do usuário, o span só leva o id (o SDK copia e-mail e nome do escopo).
    if (ATRIBUTOS_DESCARTADOS.test(chave) || /^user\.(?!id$)/.test(chave)) continue;
    if (typeof valor === 'string') {
      const texto = semTextoDeTela(valor);
      atributos[chave] = mascararTexto(ATRIBUTOS_DE_ENDERECO.test(chave) ? texto.replace(/[?#]\S*/g, '') : texto);
    } else {
      atributos[chave] = mascararValor(valor);
    }
  }
  span.attributes = atributos as T['attributes'];
  return span;
}

/**
 * Teto de eventos enviados por aba.
 *
 * O plano gratuito do Sentry aceita 5.000 erros por mês somando TODOS os
 * sistemas e não tem limite de taxa por projeto (isso é do plano Business).
 * Sem este teto, uma tela em laço de erro gastaria a cota do mês em minutos.
 *
 * - O MESMO erro sai no máximo `tetoRepeticao` vezes enquanto a aba estiver
 *   aberta (não zera: laço de erro não volta a gastar cota).
 * - Erros DIFERENTES saem no máximo `tetoTotal` vezes por janela; a janela zera
 *   para que uma aba aberta o dia inteiro continue relatando erro novo.
 */
export const TETO_EVENTOS_POR_JANELA = 20;
export const TETO_REPETICAO_POR_ABA = 2;
export const JANELA_DO_TETO_MS = 60 * 60 * 1000;
/** Limite de assinaturas lembradas; acima disso a aba para de enviar. */
const MAXIMO_DE_ASSINATURAS = 500;

export function criarTetoPorSessao(
  tetoTotal = TETO_EVENTOS_POR_JANELA,
  tetoRepeticao = TETO_REPETICAO_POR_ABA,
  janelaMs = JANELA_DO_TETO_MS,
  agora: () => number = Date.now
): (assinatura: string) => boolean {
  let inicioDaJanela = agora();
  let enviadosNaJanela = 0;
  const repeticoes = new Map<string, number>();
  return (assinatura: string): boolean => {
    const instante = agora();
    if (instante - inicioDaJanela >= janelaMs) {
      inicioDaJanela = instante;
      enviadosNaJanela = 0;
    }
    if (enviadosNaJanela >= tetoTotal) return false;
    const vezes = repeticoes.get(assinatura) ?? 0;
    if (vezes >= tetoRepeticao) return false;
    if (vezes === 0 && repeticoes.size >= MAXIMO_DE_ASSINATURAS) return false;
    repeticoes.set(assinatura, vezes + 1);
    enviadosNaJanela += 1;
    return true;
  };
}

/**
 * O SDK descreve o elemento clicado com `aria-label`, `title`, `alt` e `name`,
 * que nas telas levam nome de cliente ou de pessoa. Só a estrutura sai.
 */
export function semTextoDeTela(seletor: string): string {
  return seletor.replace(/\[(?:aria-label|title|alt|name)="[\s\S]*?"\](?=\[|$| > )/g, '');
}

/**
 * Objeto lançado que não é `Error` (comum no erro do banco) é copiado inteiro
 * pelo SDK em `extra.__serialized__`, com nomes que a máscara não reconhece.
 * Ficam só o código e a mensagem.
 */
export function cortarObjetoCopiado(extra: Record<string, unknown>): Record<string, unknown> {
  const copia = extra.__serialized__ as Record<string, unknown> | undefined;
  if (!copia) return extra;
  return { ...extra, __serialized__: { code: copia.code, message: copia.message } };
}
