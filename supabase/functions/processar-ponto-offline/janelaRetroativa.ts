// Janela de retroatividade da batida offline (etapa 313).
//
// Módulo puro de propósito: `index.ts` sobe o `serve()` do Deno ao ser
// importado, o que o `deno test` da CI recusa (NotCapable: net access) e faria
// o teste precisar de listener aberto. Aqui a lógica de faixas pode ser testada
// sem tocar na rede.
//
// O relógio que vale é o do servidor: o aparelho não é fonte confiável de
// horário. Os números são decisão de negócio do dono — trocar só as constantes,
// não a lógica.
export const TOLERANCIA_FUTURO_MIN = 5;
export const JANELA_RETROATIVA_HORAS = 72;
export const LIMITE_ABSOLUTO_DIAS = 30;

/** `data` (YYYY-MM-DD) e `hora` (HH:mm) a partir do timestamp do cliente, sem estourar com formato torto. */
export function partirTimestamp(
  timestamp: string,
): { data: string; hora: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(timestamp);
  if (!m) return null;
  return { data: `${m[1]}-${m[2]}-${m[3]}`, hora: `${m[4]}:${m[5]}` };
}

/** Atraso medido pelo relógio do servidor, em horas (negativo = horário no futuro). */
export function atrasoEmHoras(timestamp: string, agoraMs: number): number {
  return (agoraMs - Date.parse(timestamp)) / 3_600_000;
}

/** `true` quando o atraso excede a janela retroativa: grava, mas o RH confere. */
export function precisaConferencia(atrasoHoras: number): boolean {
  return atrasoHoras > JANELA_RETROATIVA_HORAS;
}
