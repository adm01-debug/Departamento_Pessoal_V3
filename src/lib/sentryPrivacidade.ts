/**
 * Privacidade e teto de volume do que vai para o Sentry (serviço externo).
 *
 * Decisão do dono em 25/12/2026: o monitoramento de erros usa o Sentry online
 * (organização `promobrindes`, dados na Europa). Regra da casa: nenhuma
 * informação de pessoa sai do sistema — só o erro técnico. Este produto mostra
 * CPF, salário e dados bancários: este módulo é a última barreira antes do envio.
 */

const PADROES: Array<[RegExp, string]> = [
  // Token JWT (sessão do Supabase) — nunca pode sair.
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, '[token]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]'],
  // CPF com ou sem pontuação.
  [/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[cpf]'],
  // Telefone brasileiro: +55, DDD e 8 ou 9 dígitos.
  [/(?:\+?55\s?)?\(?\b[1-9]\d\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b/g, '[telefone]'],
];

/** Troca e-mail, CPF, telefone e token por marcadores. */
export function mascararTexto(texto: string): string {
  let saida = texto;
  for (const [padrao, marcador] of PADROES) saida = saida.replace(padrao, marcador);
  return saida;
}

/** Aplica `mascararTexto` em todo texto de um valor qualquer (com limite de profundidade). */
export function mascararValor(valor: unknown, profundidade = 0): unknown {
  if (typeof valor === 'string') return mascararTexto(valor);
  if (profundidade >= 6 || valor === null || typeof valor !== 'object') return valor;
  if (Array.isArray(valor)) return valor.map((item) => mascararValor(item, profundidade + 1));
  const saida: Record<string, unknown> = {};
  for (const [chave, item] of Object.entries(valor as Record<string, unknown>)) {
    saida[chave] = mascararValor(item, profundidade + 1);
  }
  return saida;
}

/**
 * Teto de eventos por carregamento de página.
 *
 * O plano gratuito do Sentry aceita 5.000 erros por mês somando TODOS os
 * sistemas e não tem limite de taxa por projeto (isso é do plano Business).
 * Sem este teto, uma tela em laço de erro gastaria a cota do mês em minutos.
 */
export const TETO_EVENTOS_POR_SESSAO = 20;
/** Quantas vezes o MESMO erro pode sair no mesmo carregamento. */
export const TETO_REPETICAO_POR_SESSAO = 2;

export function criarTetoPorSessao(
  tetoTotal = TETO_EVENTOS_POR_SESSAO,
  tetoRepeticao = TETO_REPETICAO_POR_SESSAO,
): (assinatura: string) => boolean {
  let enviados = 0;
  const repeticoes = new Map<string, number>();
  return (assinatura: string): boolean => {
    if (enviados >= tetoTotal) return false;
    const vezes = repeticoes.get(assinatura) ?? 0;
    if (vezes >= tetoRepeticao) return false;
    repeticoes.set(assinatura, vezes + 1);
    enviados += 1;
    return true;
  };
}
