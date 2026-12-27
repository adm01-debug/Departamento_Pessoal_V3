/**
 * Offset UTC da hora legal de Brasília (`America/Sao_Paulo`) numa data/hora de
 * parede `YYYY-MM-DDTHH:mm:ss`.
 *
 * O parser AFDT gravava sempre `-03:00`. No horário de verão (2008-2019,
 * inclusive o período vigente em 2019: 4/nov a 16/fev) a hora legal é
 * `-02:00`, então toda marcação do período caía 1h deslocada — e a
 * conciliação com o ponto batido no app acusava divergência de 3.600 s.
 * Desde 2019 não há mais horário de verão no Brasil, mas os arquivos
 * históricos continuam sendo reprocessados, e o cálculo pela timezone nomeada
 * também acompanha uma eventual volta.
 */
export const TZ_BRASILIA = 'America/Sao_Paulo';

// Criar o formatador custa muito mais que usá-lo, e a função roda uma vez por linha do arquivo.
const FORMATO_BRASILIA = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ_BRASILIA,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function offsetHorarioBrasilia(localSemOffset: string): string {
  // Sem offset explícito o motor assume UTC; o que interessa é qual parede
  // local essa interpretação produz em Brasília.
  const instante = new Date(`${localSemOffset}Z`);
  if (Number.isNaN(instante.getTime())) return '-03:00';
  const parts = FORMATO_BRASILIA.formatToParts(instante);
  const hora = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minuto = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const diferenca = hora * 60 + minuto - instante.getUTCHours() * 60 - instante.getUTCMinutes();
  // Normaliza o cruzamento de meia-noite (-1 dia = -1440, +1 dia = +1440).
  const minutos = ((diferenca + 1440 * 1.5) % 1440) - 720;
  const sinal = minutos < 0 ? '-' : '+';
  const abs = Math.abs(minutos);
  return `${sinal}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}
