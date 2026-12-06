/** Item ponto-jorn-0246: um lançamento de hora extra não pode passar de 24h. */
export const HORAS_MAXIMAS_POR_DIA = 24;

/** Devolve a mensagem de erro do campo de horas, ou null quando está válido. */
export function erroHorasSolicitadas(valor: string): string | null {
  if (valor.trim() === '') return null;
  const horas = Number(valor.replace(',', '.'));
  if (!Number.isFinite(horas)) return 'Informe um número de horas.';
  if (horas <= 0) return 'As horas devem ser maiores que zero.';
  if (horas > HORAS_MAXIMAS_POR_DIA) return `No máximo ${HORAS_MAXIMAS_POR_DIA}h por solicitação.`;
  return null;
}
