import { addDaysLocal, formatDateLocalISO, parseDateLocalISO } from '@/utils/dateLocal';

/**
 * JANELA DE BUSCA DA AUDITORIA UNIFICADA.
 *
 * `search_audit_unified` sempre aceitou `_from`/`_to`, com default de 30 dias;
 * a tela nunca os enviava, então tudo anterior a 30 dias ficava inalcançável —
 * inclusive trilhas inteiras que só têm registro antigo. O recorte é feito em
 * dia local (não UTC) para que o dia escolhido entre inteiro no intervalo:
 * em UTC-3, `new Date('2026-10-28').toISOString()` cai no dia 27 às 21h.
 */
export const JANELA_PADRAO_DIAS = 30;

export interface JanelaAuditoria {
  de: string;
  ate: string;
}

/** Mantém o comportamento anterior da tela como ponto de partida: 30 dias. */
export function janelaPadrao(hoje: Date = new Date()): JanelaAuditoria {
  return {
    de: formatDateLocalISO(addDaysLocal(hoje, -JANELA_PADRAO_DIAS)),
    ate: formatDateLocalISO(hoje),
  };
}

export function validarJanela({ de, ate }: JanelaAuditoria): string | null {
  const inicio = parseDateLocalISO(de);
  const fim = parseDateLocalISO(ate);
  if (!inicio) return 'Informe a data inicial.';
  if (!fim) return 'Informe a data final.';
  if (inicio.getTime() > fim.getTime()) return 'A data inicial não pode ser depois da final.';
  return null;
}

/**
 * Converte a janela em instantes absolutos para a RPC: início do primeiro dia
 * e fim do último (23:59:59.999), ambos no fuso do usuário. `null` quando a
 * janela é inválida — quem chama não deve consultar nesse caso.
 */
export function intervaloParaRpc({ de, ate }: JanelaAuditoria): { _from: string; _to: string } | null {
  if (validarJanela({ de, ate })) return null;
  const inicio = parseDateLocalISO(de)!;
  const fim = parseDateLocalISO(ate)!;
  fim.setHours(23, 59, 59, 999);
  return { _from: inicio.toISOString(), _to: fim.toISOString() };
}
