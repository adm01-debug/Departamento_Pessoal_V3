import type { AdiantamentoItem } from '@/types/descontos';

/**
 * Só dá para desfazer uma aprovação enquanto o dinheiro não saiu: com
 * `data_pagamento` preenchido o adiantamento já foi pago e o estorno é
 * financeiro, não de cadastro.
 */
export function podeCancelarAdiantamento(a: Pick<AdiantamentoItem, 'status' | 'data_pagamento'>): boolean {
  return a.status === 'aprovado' && !a.data_pagamento;
}
