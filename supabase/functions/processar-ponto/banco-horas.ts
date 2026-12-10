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
// Etapa 124 do QA (RN-23): o crédito automático entrava como um único
// lançamento 1:1 (`heBancoMin = extra50Min + extra100Min`), misturando hora de
// dia útil (50%) com hora de domingo/feriado (100%). Quem trabalhou domingo
// recebia o mesmo crédito de quem trabalhou terça — passivo acumulando contra
// o art. 59 §3º da CLT. O crédito passa a ser separado por natureza; o saldo
// continua medindo TEMPO (a majoração vale no pagamento, etapa 126).

export type PercentualAdicional = 50 | 100;

/** Fatia de minutos extras de uma natureza. */
export interface CreditoNatureza {
  percentual: PercentualAdicional;
  minutos: number;
}

/** Lançamento de crédito automático já existente para o dia. */
export interface LancamentoCredito {
  id: string;
  /** `null` nos créditos gravados antes da etapa 124 (sem natureza). */
  percentual_adicional: number | null;
}

export type EscritaBancoHoras =
  | { acao: 'insert'; percentual: PercentualAdicional; minutos: number }
  | { acao: 'update'; id: string; percentual: PercentualAdicional; minutos: number }
  | { acao: 'delete'; id: string };

/**
 * Decide, por natureza, o que escrever no `banco_horas` para um dia.
 *
 * - Acordo desligado (`bancoAtivo = false`) remove o crédito automático do dia,
 *   como antes: hora extra volta a ser paga na folha.
 * - Crédito legado (`percentual_adicional IS NULL`) é reaproveitado como o
 *   lançamento da primeira natureza do dia — assim o saldo do dia não é
 *   duplicado no primeiro reprocessamento depois desta etapa.
 * - Reprocesso com o mesmo extra atualiza em vez de inserir (idempotência por
 *   colaborador + data + motivo + percentual).
 */
export function escritasDoDia(
  extra50Min: number,
  extra100Min: number,
  bancoAtivo: boolean,
  existentes: LancamentoCredito[],
): EscritaBancoHoras[] {
  const legado = existentes.find((e) => e.percentual_adicional == null) ?? null;
  const porPercentual = new Map<number, LancamentoCredito>();
  for (const e of existentes) {
    if (e.percentual_adicional == null) continue;
    porPercentual.set(Number(e.percentual_adicional), e);
  }

  const alvos: CreditoNatureza[] = bancoAtivo
    ? [
        { percentual: 50 as const, minutos: Math.max(0, Math.round(extra50Min)) },
        { percentual: 100 as const, minutos: Math.max(0, Math.round(extra100Min)) },
      ].filter((c) => c.minutos > 0)
    : [];

  const usados = new Set<string>();
  const escritas: EscritaBancoHoras[] = [];

  for (const alvo of alvos) {
    const direto = porPercentual.get(alvo.percentual);
    if (direto) {
      usados.add(direto.id);
      escritas.push({ acao: 'update', id: direto.id, percentual: alvo.percentual, minutos: alvo.minutos });
      continue;
    }
    if (legado && !usados.has(legado.id)) {
      usados.add(legado.id);
      escritas.push({ acao: 'update', id: legado.id, percentual: alvo.percentual, minutos: alvo.minutos });
      continue;
    }
    escritas.push({ acao: 'insert', percentual: alvo.percentual, minutos: alvo.minutos });
  }

  for (const e of existentes) {
    if (!usados.has(e.id)) escritas.push({ acao: 'delete', id: e.id });
  }
  return escritas;
}

/** Minutos que vão ao banco no dia — soma das duas naturezas. */
export function minutosAoBanco(escritas: EscritaBancoHoras[]): number {
  return escritas.reduce((total, e) => (e.acao === 'delete' ? total : total + e.minutos), 0);
}
