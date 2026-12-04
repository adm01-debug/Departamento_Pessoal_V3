/**
 * QA 204 — separa data e hora de um timestamp vindo do app offline.
 *
 * O app pode enviar ISO com "T" (`2026-11-20T08:00:00.000Z`) ou com espaço
 * (`2026-11-20 08:00`). Fatiar com `split('T')[1].split('.')` lançava
 * TypeError no segundo formato; a exceção caía no catch genérico, a batida
 * voltava em `details` e o aparelho reenviava para sempre. Aqui o formato
 * inválido vira resultado explícito, para a função recusar de vez.
 */
export type TimestampSeparado =
  | { data: string; hora: string; erro?: undefined }
  | { data?: undefined; hora?: undefined; erro: string };

const DATA_HORA = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;

/** `2026-11-20T08:00:00Z` ou `2026-11-20 08:00` → `{ data: '2026-11-20', hora: '08:00' }`. */
export function separarTimestampDataHora(timestamp: unknown): TimestampSeparado {
  if (typeof timestamp !== 'string' || timestamp.trim() === '') {
    return { erro: 'Timestamp ausente ou não textual' };
  }
  const m = DATA_HORA.exec(timestamp.trim());
  if (!m) return { erro: `Timestamp inválido: "${timestamp}" (esperado AAAA-MM-DDTHH:MM)` };
  const [, ano, mes, dia, hora] = m;
  const mesNum = Number(mes);
  const diaNum = Number(dia);
  if (mesNum < 1 || mesNum > 12 || diaNum < 1 || diaNum > 31 || Number(hora) > 23 || Number(m[5]) > 59) {
    return { erro: `Timestamp fora de faixa: "${timestamp}"` };
  }
  return { data: `${ano}-${mes}-${dia}`, hora: `${hora}:${m[5]}` };
}
