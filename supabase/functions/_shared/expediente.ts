/**
 * Horário do departamento (migration 20261228100000), para quem não tem jornada
 * própria. Só vale inteiro: faltando dias, entrada, saída ou almoço, está a
 * confirmar, e o ponto não gera hora extra nem falta.
 */
export interface ExpedienteDepartamento {
  /** 0 domingo a 6 sábado. */
  expediente_dias: number[] | null;
  expediente_entrada: string | null;
  expediente_saida: string | null;
  expediente_intervalo_minutos: number | null;
}

export interface ExpedienteCompleto {
  dias: number[];
  /** Minutos desde a meia-noite. */
  entrada: number;
  intervalo: number;
  /** Minutos de trabalho por dia. */
  minutos: number;
  horaEntrada: string;
  horaSaida: string;
}

const emMinutos = (hora: string): number => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

/** `null` = a confirmar. */
export function expedienteCompleto(d: ExpedienteDepartamento | null | undefined): ExpedienteCompleto | null {
  if (!d?.expediente_dias?.length || !d.expediente_entrada || !d.expediente_saida || d.expediente_intervalo_minutos == null) return null;
  const entrada = emMinutos(d.expediente_entrada);
  let duracao = emMinutos(d.expediente_saida) - entrada;
  if (duracao <= 0) duracao += 1440; // vira a noite
  const minutos = duracao - d.expediente_intervalo_minutos;
  if (minutos <= 0) return null;
  return {
    dias: d.expediente_dias,
    entrada,
    intervalo: d.expediente_intervalo_minutos,
    minutos,
    horaEntrada: d.expediente_entrada.slice(0, 5),
    horaSaida: d.expediente_saida.slice(0, 5),
  };
}
