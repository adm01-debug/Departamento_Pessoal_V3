// Horas de um dia do ponto, como a folha e a média das férias as contam.

/** Interval do Postgres ("HH:MM:SS" ou {hours,minutes,seconds}) → horas decimais. */
export function intervaloParaHoras(v: unknown): number {
  if (!v) return 0;
  if (typeof v === 'string') {
    const parts = v.split(':');
    if (parts.length >= 2) {
      return (parseInt(parts[0], 10) || 0) + (parseInt(parts[1], 10) || 0) / 60 + (parseInt(parts[2], 10) || 0) / 3600;
    }
  }
  if (typeof v === 'object') {
    const o = v as { hours?: number; minutes?: number; seconds?: number };
    return (o.hours || 0) + (o.minutes || 0) / 60 + (o.seconds || 0) / 3600;
  }
  return 0;
}

export interface DiaDoPonto {
  horas_extras?: unknown;
  horas_extras_50?: unknown;
  horas_extras_100?: unknown;
  he_banco_horas?: unknown;
  horas_noturnas?: unknown;
  horas_falta?: unknown;
}

export const COLUNAS_HORAS =
  'horas_extras, horas_extras_50, horas_extras_100, horas_noturnas, he_banco_horas, horas_falta';

/**
 * Registro anterior às colunas por faixa (as três nulas): o total vira hora extra a
 * 50%. '00:00' gravado é zero de verdade: hora já enviada ao banco não se paga de novo.
 */
export function horasDoDia(r: DiaDoPonto) {
  const antigo = (r.horas_extras_50 ?? null) === null && (r.horas_extras_100 ?? null) === null
    && (r.he_banco_horas ?? null) === null;
  return {
    he50: intervaloParaHoras(antigo ? r.horas_extras : r.horas_extras_50),
    he100: antigo ? 0 : intervaloParaHoras(r.horas_extras_100),
    noturno: intervaloParaHoras(r.horas_noturnas),
    faltas: intervaloParaHoras(r.horas_falta),
  };
}
