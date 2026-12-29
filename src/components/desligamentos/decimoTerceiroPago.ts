import { useQuery } from '@tanstack/react-query';
import { lerDecimoTerceiroPago, type DecimoTerceiroRegistrado } from '@/services/decimoTerceiroPagoService';
import type { DecimoTerceiroPago } from '../../../supabase/functions/_shared/decimoTerceiroRescisao';

export type Situacao13 = '' | 'nada' | 'primeira' | 'inteiro';
/** Resposta do RH. Vazia enquanto ninguém respondeu: o cálculo não começa. */
export interface Resposta13 {
  situacao: Situacao13;
  valor?: number;
}

/** Resposta pronta para o motor, ou `undefined` se ainda falta responder. */
export function pagoDaResposta(r: Resposta13): DecimoTerceiroPago | undefined {
  if (r.situacao === 'nada') return { valor: 0, quitado: false };
  if (!r.situacao || !r.valor || r.valor <= 0) return undefined;
  return { valor: r.valor, quitado: r.situacao === 'inteiro' };
}

export function respostaDoPago(p: DecimoTerceiroPago | null | undefined): Resposta13 {
  if (!p) return { situacao: '' };
  if (p.valor <= 0) return { situacao: 'nada' };
  return { situacao: p.quitado ? 'inteiro' : 'primeira', valor: p.valor };
}

/** A folha responde pelo RH só quando o registro fecha sozinho. */
export function respostaDaFolha(r: DecimoTerceiroRegistrado | null | undefined): Resposta13 {
  return respostaDoPago(r?.aConferir ? null : r);
}

/** O que a folha registrou para esta pessoa, no ano da saída. */
export function useDecimoTerceiroRegistrado(colaboradorId?: string, empresaId?: string, ano?: number) {
  return useQuery({
    queryKey: ['decimo-terceiro-pago', empresaId, colaboradorId, ano],
    queryFn: () => lerDecimoTerceiroPago(colaboradorId!, empresaId!, ano!),
    enabled: Boolean(colaboradorId && empresaId && ano),
  });
}
