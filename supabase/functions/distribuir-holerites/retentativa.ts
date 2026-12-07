/**
 * QA-240 (TR-21): retentativa dos holerites que falharam.
 *
 * O filtro antigo só reprocessava `enfileirado`, então uma linha marcada
 * `falhou` (rate limit do provedor, timeout) nunca mais era tentada — o
 * colaborador simplesmente não recebia o holerite. Não existe coluna de
 * tentativas em `holerite_distribuicoes`, então a contagem mora no próprio
 * texto de `erro`, no formato `retry:<n>:<motivo>`.
 *
 * O teto existe para uma falha permanente (e-mail inexistente, telefone
 * inválido) não virar retentativa infinita a cada abertura da tela.
 */

/** Quantas vezes uma entrega `falhou` volta para a fila. */
export const MAX_TENTATIVAS = 5;

/** Prefixo que marca a contagem dentro de `erro`. */
const PREFIXO = 'retry:';

/** Extrai quantas tentativas já foram feitas a partir do texto de `erro`. */
export function tentativasFeitas(erro: string | null | undefined): number {
  if (!erro || !erro.startsWith(PREFIXO)) return 0;
  const n = Number.parseInt(erro.slice(PREFIXO.length), 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** Motivo original, sem o prefixo de contagem. */
export function motivoOriginal(erro: string | null | undefined): string | null {
  if (!erro) return null;
  if (!erro.startsWith(PREFIXO)) return erro;
  const resto = erro.slice(PREFIXO.length);
  const corte = resto.indexOf(':');
  return corte === -1 ? resto : resto.slice(corte + 1) || null;
}

/** Texto de `erro` com a tentativa incrementada. */
export function erroComTentativa(erro: string | null | undefined): string {
  const n = tentativasFeitas(erro) + 1;
  const motivo = motivoOriginal(erro);
  return motivo ? `${PREFIXO}${n}:${motivo}` : `${PREFIXO}${n}`;
}

/**
 * Decide, sem I/O, se uma linha `falhou` volta para a fila nesta invocação.
 * `portal` é entrega passiva (não há envio a refazer) e fica de fora.
 */
export function deveRetentar(
  linha: { status: string; canal: string; erro?: string | null },
  maximo: number = MAX_TENTATIVAS,
): boolean {
  if (linha.status !== 'falhou') return false;
  if (linha.canal === 'portal') return false;
  return tentativasFeitas(linha.erro) < maximo;
}