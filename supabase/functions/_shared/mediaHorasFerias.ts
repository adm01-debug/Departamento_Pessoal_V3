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

/** Horas somadas dos meses sem ponto no sistema, informadas pelo RH. */
export interface HorasSemPonto {
  he50: number;
  he100: number;
  noturno: number;
}

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Meses do período (contados da data de início) sem nenhum dia de ponto, no começo, no
 * meio ou no fim, e os trechos que eles formam. Sobra menor que 15 dias não conta (CLT, art. 146).
 */
export function mesesSemPonto(p: { inicio: string; fim: string; hoje: string; datas: string[] }): {
  meses: number;
  trechos: Array<{ de: string; ate: string }>;
} {
  const inicio = data(p.inicio);
  const limite = p.hoje < p.fim ? p.hoje : p.fim;
  const total = Math.min(12, avosDesdeInicio(inicio, data(limite)));
  const marco = (n: number) => {
    const ultimo = new Date(inicio.getFullYear(), inicio.getMonth() + n + 1, 0).getDate();
    return new Date(inicio.getFullYear(), inicio.getMonth() + n, Math.min(inicio.getDate(), ultimo));
  };
  const trechos: Array<{ de: string; ate: string }> = [];
  let meses = 0;
  let anteriorVazio = false;
  for (let n = 0; n < total; n++) {
    const de = iso(marco(n));
    const vespera = marco(n + 1);
    vespera.setDate(vespera.getDate() - 1);
    const ate = iso(vespera) < limite ? iso(vespera) : limite;
    const vazio = !p.datas.some((d) => d >= de && d <= ate);
    if (vazio) {
      meses++;
      if (anteriorVazio) trechos[trechos.length - 1].ate = ate;
      else trechos.push({ de, ate });
    }
    anteriorVazio = vazio;
  }
  return { meses, trechos };
}

export function mediaHorasFerias(p: {
  dias: DiaDoPonto[];
  valorHora: number;
  percentualNoturno: number;
  /** Período aquisitivo e dia do cálculo, 'AAAA-MM-DD'. */
  inicio: string;
  fim: string;
  hoje: string;
  semPonto?: HorasSemPonto;
}): number {
  const ate = p.hoje < p.fim ? p.hoje : p.fim;
  const meses = Math.min(12, Math.max(1, avosDesdeInicio(data(p.inicio), data(ate))));
  const horasPagas = [...p.dias.map(horasDoDia), ...(p.semPonto ? [p.semPonto] : [])].reduce(
    (t, h) => t + h.he50 * 1.5 + h.he100 * 2 + h.noturno * FATOR_HORA_NOTURNA * (p.percentualNoturno / 100),
    0,
  );
  return roundCents((horasPagas * p.valorHora) / meses);
}
