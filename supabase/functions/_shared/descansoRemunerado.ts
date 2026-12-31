import { type FeriadoCadastrado, feriadoValeEm, type Local } from './feriadoDoLocal.ts';

/**
 * Dias úteis e de descanso (domingos e feriados) do mês, para o descanso
 * remunerado sobre horas extras. A mesma conta na tela e na função `calcular-folha`:
 * só entram os feriados de onde a pessoa trabalha.
 * Sábado conta como dia útil, como antes: mudar isso depende do contador.
 *
 * @param competencia `AAAA-MM`
 */
export function descansoDoMes(
  competencia: string,
  feriados: FeriadoCadastrado[],
  local: Local,
): { diasUteis: number; domingosFeriados: number } {
  const [ano, mes] = competencia.split('-').map(Number);
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const doLugar = new Set(feriados.filter((f) => feriadoValeEm(f, local)).map((f) => f.data));
  let domingosFeriados = 0;
  for (let d = 1; d <= diasNoMes; d++) {
    const dia = `${competencia}-${String(d).padStart(2, '0')}`;
    if (new Date(`${dia}T12:00:00Z`).getUTCDay() === 0 || doLugar.has(dia)) domingosFeriados++;
  }
  return { diasUteis: diasNoMes - domingosFeriados, domingosFeriados };
}
