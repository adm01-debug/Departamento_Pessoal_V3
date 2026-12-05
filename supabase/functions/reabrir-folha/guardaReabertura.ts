// Etapa 118/121 (RN-15, RN-16): as decisões que impedem reabrir uma folha.
// Vivem num módulo puro — sem cliente, sem rede — porque teste é a única coisa
// que impede uma refatoração futura de remover a trava em silêncio. A ordem
// importa e é a do handler: dinheiro pago -> eSocial -> janela contábil.

export interface ContextoReabertura {
  /** IDs dos colaboradores com item `status_pagamento = 'pago'`. */
  itensPagos: string[];
  esocialStatus: string | null | undefined;
  overrideEsocial: boolean;
  isAdmin: boolean;
  dataFechamento: string | null | undefined;
  agoraMs: number;
  janelaAuditoriaDias: number;
}

export type DecisaoReabertura =
  | { permitido: true }
  | {
      permitido: false;
      mensagem: string;
      status: number;
      code: string;
      fields: Array<{ field: string; message: string }>;
    };

export function avaliarReabertura(c: ContextoReabertura): DecisaoReabertura {
  // 1) Item pago primeiro: nenhum override, nem do admin, libera reabrir
  //    dinheiro já pago — o holerite que serviu de prova do pagamento deixaria
  //    de existir e o valor poderia ser recalculado e pago de novo.
  if (c.itensPagos.length > 0) {
    return {
      permitido: false,
      mensagem: 'Esta folha tem itens já pagos e não pode ser reaberta',
      status: 409,
      code: 'PAYROLL_ITEM_PAID',
      fields: [{ field: c.itensPagos[0], message: 'item de folha já pago' }],
    };
  }

  // 2) eSocial transmitido: precisa de override explícito, e o override
  //    requer admin — o pedido sozinho não basta.
  if (c.esocialStatus === 'enviado') {
    if (!c.overrideEsocial) {
      return {
        permitido: false,
        mensagem: 'Folha já transmitida ao eSocial — reabertura requer override explícito',
        status: 403,
        code: 'ESOCIAL_LOCK',
        fields: [],
      };
    }
    if (!c.isAdmin) {
      return {
        permitido: false,
        mensagem: 'Override do eSocial requer role admin',
        status: 403,
        code: 'ESOCIAL_OVERRIDE_DENIED',
        fields: [],
      };
    }
  }

  // 3) Janela de auditoria contábil.
  if (c.dataFechamento) {
    const fechadaEmMs = new Date(c.dataFechamento).getTime();
    if (Number.isNaN(fechadaEmMs)) {
      // Data corrompida não vira "sem fechamento": sem idade confiável, só o
      // admin decide.
      return {
        permitido: false,
        mensagem: 'Data de fechamento inválida — reabertura requer role admin',
        status: 403,
        code: 'AUDIT_WINDOW_LOCK',
        fields: [],
      };
    }
    const idadeDias = (c.agoraMs - fechadaEmMs) / 86_400_000;
    if (idadeDias > c.janelaAuditoriaDias && !c.isAdmin) {
      return {
        permitido: false,
        mensagem: `Folha fechada há mais de ${c.janelaAuditoriaDias} dias — reabertura requer role admin`,
        status: 403,
        code: 'AUDIT_WINDOW_LOCK',
        fields: [],
      };
    }
  }

  return { permitido: true };
}
