// Etapa 125 do plano (`docs/qa/04-PLANO.md`): o teto `saldo_maximo_horas` de
// `banco_horas_config` era lido por ninguém. Com acordo ativo, TODA hora extra
// ia para o saldo (`index.ts` fazia `heBancoMin = extraTotalMin`), então o
// passivo crescia sem limite e a hora que deveria ser paga já não aparecia na
// folha. Aqui fica a divisão pura entre "vai ao banco" e "paga agora"; o
// `index.ts` só executa.
//
// Decisão: o excedente do teto é pago com a natureza de origem (50% ou 100%),
// nunca jogado dentro do saldo — art. 59 §3º da CLT (o saldo é tempo, a
// majoração vale no pagamento). A ordem de consumo é a mesma da gravação do
// crédito: 50% primeiro, 100% depois, para o resultado não depender do
// histórico de reprocessamento.

export interface QuotaBanco {
  /** Minutos que permanecem no saldo, por natureza. */
  banco50: number;
  banco100: number;
  /** Minutos pagos na folha, por natureza. */
  pago50: number;
  pago100: number;
}

export interface EntradaQuotaBanco {
  extra50Min: number;
  extra100Min: number;
  /** Acordo ativo e compensação ligada — sem isso nada vai ao saldo. */
  bancoAtivo: boolean;
  /** Saldo vigente do colaborador ANTES deste dia, em minutos (pode ser negativo). */
  saldoAtualMin: number;
  /** `banco_horas_config.saldo_maximo_horas` (horas). null/ausente = sem teto. */
  tetoHoras: number | null | undefined;
}

const minutosValidos = (valor: number): number =>
  Number.isFinite(valor) && valor > 0 ? Math.round(valor) : 0;

export function dividirEntreBancoEPagamento(entrada: EntradaQuotaBanco): QuotaBanco {
  const extra50 = minutosValidos(entrada.extra50Min);
  const extra100 = minutosValidos(entrada.extra100Min);

  if (!entrada.bancoAtivo) {
    return { banco50: 0, banco100: 0, pago50: extra50, pago100: extra100 };
  }

  const teto = entrada.tetoHoras;
  // Sem teto configurado, nada sobra: comportamento anterior preservado.
  if (teto === null || teto === undefined || !Number.isFinite(Number(teto)) || Number(teto) <= 0) {
    return { banco50: extra50, banco100: extra100, pago50: 0, pago100: 0 };
  }

  const saldo = Number.isFinite(entrada.saldoAtualMin) ? entrada.saldoAtualMin : 0;
  const tetoMin = Math.round(Number(teto) * 60);
  // Saldo negativo libera espaço total: o débito pendente é compensado antes.
  const disponivel = Math.max(0, tetoMin - Math.max(0, saldo));

  const banco50 = Math.min(extra50, disponivel);
  const banco100 = Math.min(extra100, Math.max(0, disponivel - banco50));

  return {
    banco50,
    banco100,
    pago50: extra50 - banco50,
    pago100: extra100 - banco100,
  };
}

/**
 * Soma o saldo de `banco_horas` para o teto. `intervalos` vem de
 * `select('tipo, horas')` — a conversão de `HH:MM:SS`/`N days HH:MM:SS` é a
 * mesma de `acaoBancoHoras` e das telas, e vive aqui para o servidor não
 * depender de `src/`.
 */
export function lerIntervaloMinutos(valor: unknown): number {
  if (typeof valor !== 'string') return 0;
  const texto = valor.trim();
  const comDias = /^(-?)(\d+)\s+days?\s*(.*)$/i.exec(texto);
  if (comDias) {
    const [, sinal, dias, resto] = comDias;
    const minutos = lerIntervaloMinutos(resto);
    return (sinal === '-' ? -1 : 1) * (Number(dias) * 1440 + minutos);
  }
  const hms = /^(-?)(\d+):(\d{2})(?::(\d{2}))?$/.exec(texto);
  if (hms) {
    const [, sinal, horas, minutos, segundos] = hms;
    const total = Number(horas) * 60 + Number(minutos) + (segundos ? Number(segundos) / 60 : 0);
    return (sinal === '-' ? -1 : 1) * Math.round(total);
  }
  return 0;
}

/** Saldo vigente a partir das linhas de `banco_horas` (crédito positivo). */
export function saldoEmMinutos(linhas: ReadonlyArray<{ tipo: string | null; horas: string | null }>): number {
  return linhas.reduce((total, linha) => {
    const minutos = lerIntervaloMinutos(linha.horas);
    return linha.tipo === 'credito' ? total + minutos : total - minutos;
  }, 0);
}
