/**
 * Ciclo de vida das versões do webhook de entrada.
 *
 * v1 continua aceita com a mesma resposta de sempre; só ganha os cabeçalhos
 * `Deprecation` (RFC 9745) e, com data marcada, `Sunset` (RFC 8594).
 * A data de encerramento é decisão de negócio: `WEBHOOK_V1_SUNSET` (ISO 8601).
 * Sem ela a v1 não expira; depois dela, v1 responde 410.
 */
export type VersaoWebhook = 'v1' | 'v2';

/** 2026-12-25T00:00:00Z, quando a v2 passou a ser a recomendada. */
const V1_DESCONTINUADA_EM = 1798156800;

export function avaliarVersao(
  versao: VersaoWebhook,
  sunset: string | undefined,
  agoraMs: number = Date.now(),
): { encerrada: boolean; headers: Record<string, string> } {
  if (versao !== 'v1') return { encerrada: false, headers: {} };

  const headers: Record<string, string> = { Deprecation: `@${V1_DESCONTINUADA_EM}` };
  if (!sunset) return { encerrada: false, headers };

  const fim = Date.parse(sunset);
  if (Number.isNaN(fim)) {
    // Data ilegível não pode derrubar quem ainda usa a v1.
    console.error('WEBHOOK_V1_SUNSET inválido, v1 segue ativa');
    return { encerrada: false, headers };
  }
  headers.Sunset = new Date(fim).toUTCString();
  return { encerrada: agoraMs >= fim, headers };
}
