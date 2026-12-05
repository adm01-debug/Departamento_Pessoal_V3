/**
 * QA 193 (ER-11): claim atomico antes de chamar o provedor.
 *
 * A Evolution API nao aceita chave de idempotencia, entao reenviar a mesma
 * linha de `holerite_distribuicoes` duplica a mensagem no WhatsApp do
 * colaborador. O CHECK da tabela nao tem o estado `enviando`, portanto o lease
 * usa `updated_at`: o UPDATE casa por `id` + `status = 'enfileirado'` e so
 * entrega a linha (uma unica vez) para quem chegou primeiro. Linhas presas de
 * uma invocacao que morreu no meio sao resgatadas depois de LEASE_MINUTOS.
 */

/** Tempo que uma linha reivindicada fica fora do alcance das outras invocacoes. */
export const LEASE_MINUTOS = 15;

export interface LinhaClaimavel {
  id: string;
  status: string;
  /** ISO-8601 de `updated_at`. */
  updated_at?: string | null;
}

/** Instante, em ISO, abaixo do qual uma linha `enfileirado` e considerada orfa. */
export function limiteLease(agora: Date, minutos: number = LEASE_MINUTOS): string {
  return new Date(agora.getTime() - minutos * 60_000).toISOString();
}

/**
 * Decide, sem I/O, se a linha pode ser reivindicada.
 * - `enviado`/`falhou`: nunca (o status final ja foi decidido).
 * - `enfileirado` recente: nao — outra invocacao esta enviando.
 * - `enfileirado` com `updated_at` acima do limite (ou ausente): orfa, resgata.
 */
export function podeReivindicar(
  linha: LinhaClaimavel,
  agora: Date,
  minutos: number = LEASE_MINUTOS,
): boolean {
  if (linha.status !== 'enfileirado') return false;
  const limite = limiteLease(agora, minutos);
  if (!linha.updated_at) return true;
  const t = Date.parse(linha.updated_at);
  if (Number.isNaN(t)) return true;
  return new Date(t).toISOString() < limite;
}
