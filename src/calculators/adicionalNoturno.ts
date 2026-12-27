/**
 * ponto-jorn-0026 (V17-C002) — adicional noturno como calculadora pura.
 *
 * Antes a regra vivia só dentro de `utils/folhaCalc.ts` e da edge
 * `calcular-folha`, e a calculadora de `beneficios.ts` só sabia aplicar a
 * hora reduzida sobre um número de horas noturnas que alguém já tinha contado
 * à mão. Não havia como responder "quanto vale 22h as 6h?" sem uma planilha.
 *
 * Regra (CLT art. 73):
 *  - a hora noturna do urbano vai das 22h às 5h;
 *  - a hora noturna é reduzida: 52 min 30 s. Cada hora cheia do relógio dentro
 *    da janela conta como 60/52,5 horas para pagamento;
 *  - adicional de 20%, salvo percentual diferente em convenção coletiva.
 */

export const HORA_NOTURNA_INICIO_MIN = 22 * 60;
export const HORA_NOTURNA_FIM_MIN = 5 * 60;
export const FATOR_HORA_REDUZIDA = 60 / 52.5;

/** Converte 'HH:MM' em minutos desde a meia-noite. Aceita '24:00'. */
export function horaParaMinutos(hora: string): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!m) throw new Error(`Horário inválido: ${hora}`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) throw new Error(`Horário inválido: ${hora}`);
  return h * 60 + min;
}

/**
 * Minutos de relógio dentro da janela noturna. Se o fim for menor que o início
 * o turno atravessa a meia-noite (ex.: 22:00 → 06:00).
 */
export function minutosNoturnos(inicio: string, fim: string): number {
  const ini = horaParaMinutos(inicio);
  const fimMin = horaParaMinutos(fim);
  const duracao = fimMin > ini ? fimMin - ini : fimMin + 24 * 60 - ini;
  let total = 0;
  for (let d = 0; d <= duracao; d += 1) {
    if (d === duracao) break;
    const absoluto = (ini + d) % (24 * 60);
    const naJanela = absoluto >= HORA_NOTURNA_INICIO_MIN || absoluto < HORA_NOTURNA_FIM_MIN;
    if (naJanela) total += 1;
  }
  return total;
}

export interface ResultadoAdicionalNoturno {
  minutosNoturnos: number;
  /** Horas de relógio dentro da janela. */
  horasRelogio: number;
  /** Horas já com a redução de 52,5 min, que são as horas pagas. */
  horasReduzidas: number;
  valorHora: number;
  adicional: number;
}

export function calcularAdicionalNoturnoPorJanela(params: {
  salarioBase: number;
  /** Divisor da hora na data (`divisorDaHora`). */
  jornadaMensal: number;
  percentual?: number;
  /** Uma ou mais faixas trabalhadas; cada faixa aceita hora de inicio e fim. */
  faixas: Array<{ inicio: string; fim: string }>;
}): ResultadoAdicionalNoturno {
  const { salarioBase, jornadaMensal, percentual = 20, faixas } = params;
  const minutos = faixas.reduce((acc, f) => acc + minutosNoturnos(f.inicio, f.fim), 0);
  const horasRelogio = minutos / 60;
  const horasReduzidas = horasRelogio * FATOR_HORA_REDUZIDA;
  const valorHora = jornadaMensal > 0 ? salarioBase / jornadaMensal : 0;
  const adicional = Math.round(valorHora * horasReduzidas * (percentual / 100) * 100) / 100;
  return { minutosNoturnos: minutos, horasRelogio, horasReduzidas, valorHora, adicional };
}
