/**
 * Etapa 146 do QA — classifica o erro do INSERT em batidas_ponto.
 *
 * A deduplicação por SELECT antes do INSERT é TOCTOU: dois aparelhos que
 * sincronizam a mesma fila em paralelo passam os dois pela checagem. Quem
 * resolve é o banco, pelas constraints únicas reais:
 *
 *   batidas_ponto_no_duplicate_batida        UNIQUE (colaborador_id, data, hora, tipo)
 *   batidas_ponto_colaborador_id_data_ordem_key UNIQUE (colaborador_id, data, ordem)
 *
 * - Violou (colaborador, data, hora, tipo)  -> a batida já existe: `duplicada`.
 *   Não é erro; o app deve tirar o item da fila.
 * - Violou (colaborador, data, ordem)       -> outra batida entrou no mesmo dia
 *   entre o MAX(ordem) e o INSERT: `reordenar`, relê o MAX e regrava.
 * - Qualquer outro erro                     -> `falha`.
 */
export type AcaoConflitoBatida = "duplicada" | "reordenar" | "falha";

const CONSTRAINT_BATIDA = "batidas_ponto_no_duplicate_batida";
const CONSTRAINT_ORDEM = "batidas_ponto_colaborador_id_data_ordem_key";

export function classificarConflitoInsert(
  code: string | undefined | null,
  message: string | undefined | null,
): AcaoConflitoBatida {
  if (code !== "23505") return "falha";
  const msg = String(message ?? "");
  if (msg.includes(CONSTRAINT_BATIDA)) return "duplicada";
  if (msg.includes(CONSTRAINT_ORDEM)) return "reordenar";
  return "falha";
}
