/**
 * SAÚDE DO SISTEMA — leitura de `public.v_system_health`.
 *
 * A view é um retrato único (uma linha) e termina com
 * `WHERE has_role(auth.uid(), 'admin'::app_role)`: quem não é admin recebe
 * ZERO LINHAS, não erro. Por isso "sem linha" significa "sem permissão", e o
 * painel precisa dizer isso — em tela de segurança, ausência de dado não pode
 * passar por "está tudo certo".
 *
 * O alarme que importa é `audit_last_event_at`: trilha de auditoria que parou
 * de receber evento é perda de prova, e ninguém percebe olhando a lista de
 * eventos (ela continua cheia dos eventos antigos).
 */

export interface SaudeSistemaRow {
  tables_with_rls: number | null;
  tables_total: number | null;
  audit_events_total: number | null;
  audit_last_event_at: string | null;
  security_alerts_open: number | null;
  fks_without_index: number | null;
  snapshot_at: string | null;
}

export interface SaudeSistema {
  tabelasComRls: number;
  tabelasTotal: number;
  rlsCompleta: boolean;
  tabelasSemRls: number;
  eventosAuditoria: number;
  ultimoEventoEm: string | null;
  horasSemEvento: number | null;
  trilhaParada: boolean;
  alertasAbertos: number;
  fksSemIndice: number;
  medidoEm: string | null;
}

/**
 * Horas sem evento de auditoria a partir das quais a trilha é tratada como
 * parada. 48 h cobre um fim de semana inteiro sem movimento no sistema.
 */
export const HORAS_TRILHA_PARADA = 48;

function numero(valor: number | null | undefined): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
}

export function avaliarSaude(linha: SaudeSistemaRow, agora: Date): SaudeSistema {
  const tabelasComRls = numero(linha.tables_with_rls);
  const tabelasTotal = numero(linha.tables_total);

  let horasSemEvento: number | null = null;
  if (linha.audit_last_event_at) {
    const ultimo = new Date(linha.audit_last_event_at).getTime();
    if (Number.isFinite(ultimo)) {
      horasSemEvento = Math.max(0, (agora.getTime() - ultimo) / 3_600_000);
    }
  }

  return {
    tabelasComRls,
    tabelasTotal,
    rlsCompleta: tabelasTotal > 0 && tabelasComRls === tabelasTotal,
    tabelasSemRls: Math.max(0, tabelasTotal - tabelasComRls),
    eventosAuditoria: numero(linha.audit_events_total),
    ultimoEventoEm: linha.audit_last_event_at,
    horasSemEvento,
    // Sem data de último evento a trilha também está parada: ou nunca gravou,
    // ou a coluna não chegou. Em conformidade, isso é alarme, não silêncio.
    trilhaParada: horasSemEvento === null || horasSemEvento > HORAS_TRILHA_PARADA,
    alertasAbertos: numero(linha.security_alerts_open),
    fksSemIndice: numero(linha.fks_without_index),
    medidoEm: linha.snapshot_at,
  };
}

/** Texto curto do tempo desde o último evento, para o cartão da trilha. */
export function descreverAtraso(horas: number | null): string {
  if (horas === null) return 'sem data';
  if (horas < 1) return 'há menos de 1 h';
  if (horas < 48) return `há ${Math.floor(horas)} h`;
  return `há ${Math.floor(horas / 24)} dias`;
}
