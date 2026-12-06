/**
 * REGRAS DE RETENÇÃO DE LOGS (LGPD art. 16) — apoio da tela.
 *
 * `lgpd_retencao_logs` é a configuração lida por `run_lgpd_purge`
 * (SECURITY DEFINER), chamada pela edge `limpeza`
 * (supabase/functions/limpeza/index.ts:143) quando um admin dispara a limpeza
 * do sistema. Cada linha ativa apaga, em lotes, tudo que passou do prazo —
 * sem volta. O prazo é mostrado em meses/anos porque quem decide retenção não
 * pensa em dias.
 */
export interface RegraRetencaoValores {
  dias: number;
  ativo: boolean;
  observacao: string | null;
}

/** Teto de 10 anos: acima disso a regra deixa de ser retenção e vira "nunca apaga". */
export const DIAS_MAXIMO = 3650;

export function validarRegraRetencao(v: RegraRetencaoValores): string | null {
  if (!Number.isInteger(v.dias)) return 'O prazo precisa ser um número inteiro de dias.';
  if (v.dias < 1) return 'O prazo precisa ser de pelo menos 1 dia.';
  if (v.dias > DIAS_MAXIMO) return `O prazo não pode passar de ${DIAS_MAXIMO} dias (10 anos).`;
  if (v.observacao !== null && v.observacao.length > 500) return 'A observação passa de 500 caracteres.';
  return null;
}

/** Prazo em linguagem de negócio: 730 → "2 anos"; 180 → "6 meses"; 45 → "45 dias". */
export function formatarPrazo(dias: number): string {
  if (dias % 365 === 0) {
    const anos = dias / 365;
    return anos === 1 ? '1 ano' : `${anos} anos`;
  }
  if (dias % 30 === 0) {
    const meses = dias / 30;
    return meses === 1 ? '1 mês' : `${meses} meses`;
  }
  return dias === 1 ? '1 dia' : `${dias} dias`;
}
