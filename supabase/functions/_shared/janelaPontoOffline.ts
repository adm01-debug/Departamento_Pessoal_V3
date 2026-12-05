/**
 * Etapa 313 — janela de retroatividade das batidas offline.
 *
 * O horário da batida vem do aparelho do colaborador. Sem limite, quem controla
 * o aparelho controla a jornada registrada — e a jornada é a base das horas
 * extras na folha. A proteção que funciona não é criptográfica (o "segredo"
 * teria de morar no navegador), é temporal e do relógio do SERVIDOR.
 *
 * Os três números são regra de negócio, não parâmetro técnico.
 */
export const TOLERANCIA_FUTURO_MIN = 5;
export const JANELA_RETROATIVA_HORAS = 72;
export const LIMITE_ABSOLUTO_DIAS = 30;

export type ClassificacaoTimestamp =
  | { tipo: 'ok'; atrasoHoras: number; marcarAnomalia: false; janelaAplicada: string }
  | {
      tipo: 'ok';
      atrasoHoras: number;
      marcarAnomalia: true;
      janelaAplicada: string;
      justificativaAnomalia: string;
    }
  | { tipo: 'futuro'; minutosFuturo: number }
  | { tipo: 'fora_da_janela'; atrasoHoras: number };

/**
 * Classifica o instante informado pelo aparelho contra o relógio do servidor.
 * `agoraMs` é injetável para o teste não depender do relógio da máquina.
 */
export function classificarTimestampOffline(
  timestamp: unknown,
  agoraMs: number = Date.now()
): ClassificacaoTimestamp {
  const instante = typeof timestamp === 'string' ? Date.parse(timestamp) : Number.NaN;
  if (!Number.isFinite(instante)) {
    // Sem instante interpretável não há como medir; quem chama trata como
    // timestamp inválido (separarTimestampDataHora já recusou antes).
    return { tipo: 'futuro', minutosFuturo: Number.POSITIVE_INFINITY };
  }
  const minutosFuturo = (instante - agoraMs) / 60_000;
  if (minutosFuturo > TOLERANCIA_FUTURO_MIN) {
    return { tipo: 'futuro', minutosFuturo };
  }
  const atrasoHoras = Math.max(0, -minutosFuturo / 60);
  if (atrasoHoras > LIMITE_ABSOLUTO_DIAS * 24) {
    return { tipo: 'fora_da_janela', atrasoHoras };
  }
  if (atrasoHoras > JANELA_RETROATIVA_HORAS) {
    // Faixa intermediária: grava e sinaliza. Apagar registro de ponto é perder
    // dado trabalhista; anotar a anomalia preserva a prova e deixa a
    // conferência para o RH.
    return {
      tipo: 'ok',
      atrasoHoras,
      marcarAnomalia: true,
      janelaAplicada: `intermediaria_${JANELA_RETROATIVA_HORAS}h`,
      // Sempre para cima: dizer "24h" para um atraso de 24.5h subestimaria a
      // retroatividade na evidência que o RH vai conferir.
      justificativaAnomalia: `Batida offline retroativa (${Math.ceil(atrasoHoras)}h) sincronizada em ${new Date(
        agoraMs
      ).toISOString()}`,
    };
  }
  return {
    tipo: 'ok',
    atrasoHoras,
    marcarAnomalia: false,
    janelaAplicada: `dentro_${JANELA_RETROATIVA_HORAS}h`,
  };
}

/** Atraso arredondado para 2 casas, para gravar em `device_metadata`. */
export function arredondarAtrasoHoras(atrasoHoras: number): number {
  return Math.round(atrasoHoras * 100) / 100;
}
