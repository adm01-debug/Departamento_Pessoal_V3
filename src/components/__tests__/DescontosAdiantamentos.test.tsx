import { describe, it, expect } from 'vitest';
import { podeCancelarAdiantamento } from '@/components/descontos/adiantamentoEdicao';

describe('podeCancelarAdiantamento (QA 174)', () => {
  it('libera só o aprovado que ainda não foi pago', () => {
    expect(podeCancelarAdiantamento({ status: 'aprovado', data_pagamento: null })).toBe(true);
  });

  it('trava o aprovado já pago — estorno é financeiro, não de cadastro', () => {
    expect(podeCancelarAdiantamento({ status: 'aprovado', data_pagamento: '2026-11-05' })).toBe(false);
  });

  it('não oferece cancelar para pendente, rejeitado, pago ou cancelado', () => {
    for (const status of ['pendente', 'rejeitado', 'pago', 'cancelado'] as const) {
      expect(podeCancelarAdiantamento({ status, data_pagamento: null })).toBe(false);
    }
  });
});
