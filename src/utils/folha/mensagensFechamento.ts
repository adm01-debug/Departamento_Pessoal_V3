// CEN-10/CEN-11 (etapa 304): o fechamento da folha devolve 422 com um `code`
// estável (`FOLHA_EMPTY`, `ITENS_MISSING`, `INTEGRITY_MISMATCH_HEADER`,
// `INTEGRITY_MISMATCH_CROSS`) e 409 `PAYROLL_ITEM_PAID`, mas a tela mostrava só
// o texto genérico do HTTP — o RH via um erro sem saber o que fazer, e a
// competência ficava travada porque recalcular é justamente o que resolve.
//
// Os códigos são contrato da edge (`_shared/folhaIntegrity.ts`) e da auditoria:
// não mudam aqui. Este módulo só traduz para linguagem de negócio e diz se há
// caminho de saída na própria tela (recalcular a folha).

export type CodigoFechamento =
  | 'FOLHA_EMPTY'
  | 'ITENS_MISSING'
  | 'INTEGRITY_MISMATCH_HEADER'
  | 'INTEGRITY_MISMATCH_CROSS'
  | 'PAYROLL_ITEM_PAID'
  | 'FOLHA_PROVISORIA'
  | 'FOLHA_LIQUIDO_NEGATIVO';

interface OrientacaoFechamento {
  mensagem: string;
  /** Recalcular a folha destrava o caso? */
  recalcular: boolean;
}

const ORIENTACOES: Record<CodigoFechamento, OrientacaoFechamento> = {
  FOLHA_EMPTY: {
    mensagem: 'Esta competência ainda não tem holerites. Recalcule a folha antes de fechar.',
    recalcular: true,
  },
  ITENS_MISSING: {
    mensagem: 'A folha não tem itens calculados. Recalcule a folha.',
    recalcular: true,
  },
  INTEGRITY_MISMATCH_CROSS: {
    mensagem:
      'Os valores dos itens não batem com os holerites — provavelmente alguém entrou ou saiu depois do último cálculo. Recalcule a folha e feche de novo.',
    recalcular: true,
  },
  INTEGRITY_MISMATCH_HEADER: {
    mensagem: 'O total da folha não bate com a soma dos holerites. Recalcule a folha.',
    recalcular: true,
  },
  PAYROLL_ITEM_PAID: {
    mensagem: 'Há itens já pagos nesta competência: reabra a folha antes de recalcular.',
    // Recalcular não resolve — o caminho é reabrir, que a tela já expõe.
    recalcular: false,
  },
  FOLHA_PROVISORIA: {
    mensagem:
      'Esta folha é provisória: foi calculada antes de sair a tabela oficial. Recalcule com a tabela publicada e feche de novo.',
    recalcular: true,
  },
  FOLHA_LIQUIDO_NEGATIVO: {
    mensagem:
      'Há pessoas com líquido negativo sem decisão. Veja a lista na tela da folha, registre o que foi decidido e feche de novo.',
    recalcular: false,
  },
};

function ehCodigoFechamento(valor: unknown): valor is CodigoFechamento {
  return typeof valor === 'string' && Object.prototype.hasOwnProperty.call(ORIENTACOES, valor);
}

/**
 * Traduz o código de erro do `fechar-folha` em texto com caminho de saída.
 * Devolve `null` para código desconhecido ou ausente — nesse caso o chamador
 * mantém a mensagem genérica (`safeErrorMessage`), que existe para não vazar
 * mensagem de Postgres para o usuário.
 */
export function mensagemFechamento(code: unknown): OrientacaoFechamento | null {
  return ehCodigoFechamento(code) ? ORIENTACOES[code] : null;
}

/** Lê o `code` de um erro lançado pelo `folhaPagamentoService.fecharFolha`. */
export function codigoDoErro(error: unknown): CodigoFechamento | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return ehCodigoFechamento(code) ? code : undefined;
}
