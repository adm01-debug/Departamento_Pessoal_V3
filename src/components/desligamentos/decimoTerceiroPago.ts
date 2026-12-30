import { useQuery } from '@tanstack/react-query';
import { lerDecimoTerceiroPago, type DecimoTerceiroRegistrado } from '@/services/decimoTerceiroPagoService';
import type { DecimoTerceiroPago } from '../../../supabase/functions/_shared/decimoTerceiroRescisao';

export type Situacao13 = '' | 'nada' | 'primeira' | 'duas';
/** Resposta do RH. Vazia enquanto ninguém respondeu: o cálculo não começa. */
export interface Resposta13 {
  situacao: Situacao13;
  primeira?: number;
  segunda?: number;
}

/** Resposta pronta para o motor, ou `undefined` se ainda falta responder. */
export function pagoDaResposta(r: Resposta13): DecimoTerceiroPago | undefined {
  if (r.situacao === 'nada') return { primeira: 0, segunda: 0 };
  if (r.situacao === 'primeira' && r.primeira) return { primeira: r.primeira, segunda: 0 };
  // Zero na 1ª é resposta válida: quem recebeu tudo em dezembro.
  if (r.situacao === 'duas' && r.segunda && r.primeira !== undefined) {
    return { primeira: r.primeira, segunda: r.segunda };
  }
  return undefined;
}

export function respostaDoPago(p: DecimoTerceiroPago | null | undefined): Resposta13 {
  if (!p) return { situacao: '' };
  if (p.segunda > 0) return { situacao: 'duas', primeira: p.primeira, segunda: p.segunda };
  return p.primeira > 0 ? { situacao: 'primeira', primeira: p.primeira } : { situacao: 'nada' };
}

/**
 * O registro da folha só vale como leitura quando veio completo: a origem é o que
 * a tela mostra e o que confere a resposta do RH. Registro sem origem não é leitura.
 */
export function registroDaFolha(r: DecimoTerceiroRegistrado | null | undefined): DecimoTerceiroRegistrado | null {
  return r && Array.isArray(r.origem) ? r : null;
}

/** A folha responde pelo RH só quando o registro fecha sozinho. */
export function respostaDaFolha(r: DecimoTerceiroRegistrado | null | undefined): Resposta13 {
  const registro = registroDaFolha(r);
  return respostaDoPago(registro?.aConferir ? null : registro);
}

/** O que a folha registrou para esta pessoa, no ano da saída. */
export function useDecimoTerceiroRegistrado(colaboradorId?: string, empresaId?: string, ano?: number) {
  return useQuery({
    queryKey: ['decimo-terceiro-pago', empresaId, colaboradorId, ano],
    queryFn: () => lerDecimoTerceiroPago(colaboradorId!, empresaId!, ano!),
    enabled: Boolean(colaboradorId && empresaId && ano),
  });
}
