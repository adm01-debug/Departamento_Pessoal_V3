// Etapa 194 do QA (ER-17): `processar-ponto` gravava o espelho do dia em
// `registros_ponto` checando o erro, mas as três escritas do crédito automático
// em `banco_horas` (insert/update/delete) não checavam nada. O update falhava
// em silêncio e a resposta devolvia `he_banco_horas` preenchido — o RH via
// horas extras na tela e nenhum crédito no banco de horas.
//
// A decisão de qual escrita fazer fica aqui (pura, testável); o `index.ts`
// só executa com `mustWrite`, que converte recusa em exceção.

export type AcaoBancoHoras = 'update' | 'insert' | 'delete' | 'none';

/**
 * Um único crédito automático por (colaborador, data): reprocesso atualiza o
 * valor em vez de duplicar lançamentos; zero extra em reprocesso remove o
 * crédito anterior.
 */
export function acaoBancoHoras(minutosExtras: number, jaExisteCredito: boolean): AcaoBancoHoras {
  if (minutosExtras > 0) return jaExisteCredito ? 'update' : 'insert';
  return jaExisteCredito ? 'delete' : 'none';
}

/** Falha ao gravar o crédito de banco de horas depois do espelho do dia. */
export class ErroBancoHoras extends Error {
  readonly codigo = 'BANCO_HORAS_WRITE_FAILED';
}
