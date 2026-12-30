/**
 * Ciclo de vida das versões do webhook de entrada.
 *
 * v1 continua aceita com a mesma resposta de sempre; só ganha os cabeçalhos
 * `Deprecation` (RFC 9745) e `Sunset` (RFC 8594). Depois da data, responde 410.
 * `WEBHOOK_V1_SUNSET` (ISO 8601) adia ou antecipa a data sem novo deploy.
 */
export type VersaoWebhook = 'v1' | 'v2';

/** 2026-12-25T00:00:00Z, quando a v2 passou a ser a recomendada. */
const V1_DESCONTINUADA_EM = 1798156800;

/** Decisão do dono: a v1 vale até o fim de 31/03/2027 (horário de Brasília). */
export const V1_ENCERRA_EM = '2027-04-01T00:00:00-03:00';

export function avaliarVersao(
  versao: VersaoWebhook,
  sunset: string | undefined,
  agoraMs: number = Date.now(),
): { encerrada: boolean; headers: Record<string, string> } {
  if (versao !== 'v1') return { encerrada: false, headers: {} };

  let fim = Date.parse(sunset || V1_ENCERRA_EM);
  if (Number.isNaN(fim)) {
    console.error('WEBHOOK_V1_SUNSET inválido, vale a data padrão');
    fim = Date.parse(V1_ENCERRA_EM);
  }
  return {
    encerrada: agoraMs >= fim,
    headers: { Deprecation: `@${V1_DESCONTINUADA_EM}`, Sunset: new Date(fim).toUTCString() },
  };
}
