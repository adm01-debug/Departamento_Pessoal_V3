// Média mensal de horas extras e adicional noturno que entra nas férias.
//
// Conta as horas do período aquisitivo e aplica o valor da hora de hoje, não o da
// época (CLT, art. 142, §§5º e 6º; Súmula 347 do TST). Divide pelos meses do
// período: 12, ou os decorridos quando ele ainda não fechou.
// NÃO inclui o descanso semanal sobre as horas extras (TST, Tema 9): depende do
// contador e do calendário por cidade.
import { avosDesdeInicio } from './avos.ts';
import { type DiaDoPonto, horasDoDia } from './horasDoPonto.ts';
import { roundCents } from './money.ts';

const FATOR_HORA_NOTURNA = 60 / 52.5;
const data = (iso: string) => {
  const [ano, mes, dia] = iso.slice(0, 10).split('-').map(Number);
  return new Date(ano, mes - 1, dia);
};

export function mediaHorasFerias(p: {
  dias: DiaDoPonto[];
  valorHora: number;
  percentualNoturno: number;
  /** Período aquisitivo e dia do cálculo, 'AAAA-MM-DD'. */
  inicio: string;
  fim: string;
  hoje: string;
}): number {
  const ate = p.hoje < p.fim ? p.hoje : p.fim;
  const meses = Math.min(12, Math.max(1, avosDesdeInicio(data(p.inicio), data(ate))));
  const horasPagas = p.dias.map(horasDoDia).reduce(
    (t, h) => t + h.he50 * 1.5 + h.he100 * 2 + h.noturno * FATOR_HORA_NOTURNA * (p.percentualNoturno / 100),
    0,
  );
  return roundCents((horasPagas * p.valorHora) / meses);
}
