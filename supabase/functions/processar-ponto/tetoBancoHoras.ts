/**
 * Etapa 125 do QA (RN-23) — teto `saldo_maximo_horas` aplicado NO CRÉDITO.
 *
 * A tela apura o saldo (vencimento + teto) em
 * `src/components/banco-horas/bancoHorasComum.ts`. Aqui está a MESMA regra do
 * lado da edge, onde o crédito nasce: excedente do teto não entra no banco de
 * horas — fica como hora extra a pagar na folha. Sem isso o teto era apenas
 * informativo e o passivo crescia sem limite.
 *
 * CLT art. 59 §2º/§3º:
 *   • `prazo_meses` ausente = 6 meses; crédito não compensado no prazo vence e
 *     não é mais compensável — por isso crédito vencido NÃO conta para o teto;
 *   • `saldo_maximo_horas` limita o crédito vigente acumulado; o que passar do
 *     teto é devido como hora extra.
 *
 * Compensação é FIFO (o débito consome o crédito MAIS ANTIGO): sem isso o teto
 * seria medido sobre crédito que já poderia ter sido compensado.
 */
import { parsePgIntervalToHours } from '../_shared/pgInterval.ts';

/** Prazo legal quando a empresa não configura: 6 meses (art. 59 §2º). */
export const PRAZO_PADRAO_MESES = 6;

/** Lançamento de `banco_horas` como o PostgREST devolve. */
export interface LancamentoBancoHoras {
  tipo: string;
  /** Coluna `interval` — chega como texto ("08:00:00", "1 day 02:00:00"). */
  horas: unknown;
  data: string;
  motivo?: string | null;
}

/** Parâmetros do acordo que afetam o crédito. */
export interface ConfigTetoBancoHoras {
  prazo_meses?: number | null;
  saldo_maximo_horas?: number | null;
}

export interface DivisaoCreditoNoTeto {
  /** Minutos de HE 50% que vão para o banco de horas. */
  banco50Min: number;
  /** Minutos de HE 100% que vão para o banco de horas. */
  banco100Min: number;
  /** Minutos de HE 50% pagos agora (não couberam no teto). */
  pago50Min: number;
  /** Minutos de HE 100% pagos agora (não couberam no teto). */
  pago100Min: number;
  /** Total que vai ao banco (= banco50Min + banco100Min). */
  bancoTotalMin: number;
  /** Crédito vigente (não vencido e não compensado) antes deste dia. */
  saldoVigenteMin: number;
  /** Teto aplicado, em minutos — `null` quando a empresa não configura. */
  tetoMin: number | null;
}

/** `YYYY-MM-DD` + meses, no último dia do mês quando o dia não existe (31/01 + 1 = 28/02). */
export function somarMeses(iso: string, meses: number): string {
  const data = (iso ?? '').slice(0, 10);
  if (!data) return '';
  const [ano, mes, dia] = data.split('-').map(Number);
  if (!ano || !mes || !dia) return '';
  const alvoMes = mes - 1 + Math.trunc(meses);
  const alvoAno = ano + Math.floor(alvoMes / 12);
  const mesFinal = ((alvoMes % 12) + 12) % 12;
  const ultimoDia = new Date(Date.UTC(alvoAno, mesFinal + 1, 0)).getUTCDate();
  const diaFinal = Math.min(dia, ultimoDia);
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${alvoAno}-${dois(mesFinal + 1)}-${dois(diaFinal)}`;
}

/**
 * Divide `total` entre duas naturezas sem inventar horas: proporcional ao peso
 * de cada uma, nunca acima do disponível, e o arredondamento cai na natureza
 * com folga. Somar os dois retorna exatamente `min(total, a + b)`.
 */
function distribuir(total: number, a: number, b: number): [number, number] {
  const disponivel = a + b;
  if (total <= 0 || disponivel <= 0) return [0, 0];
  if (total >= disponivel) return [a, b];
  const proporcao = total / disponivel;
  let pa = Math.min(a, Math.round(a * proporcao));
  let pb = Math.min(b, total - pa);
  const sobra = total - pa - pb;
  if (sobra > 0) pa = Math.min(a, pa + sobra);
  pb = Math.min(b, total - pa);
  return [Math.max(0, pa), Math.max(0, pb)];
}

/**
 * Decide quanto do extra do dia cabe no banco de horas e quanto é pago agora.
 *
 * `lancamentos` são os lançamentos do colaborador ANTES deste dia (o histórico
 * que já está no banco). `hoje` é `YYYY-MM-DD` explícito para o teste não
 * apodrecer. `ignorarData` exclui o crédito do dia recalculado, para o
 * reprocesso ser idempotente.
 */
export function dividirCreditoNoTeto(
  extra50Min: number,
  extra100Min: number,
  lancamentos: readonly LancamentoBancoHoras[],
  config: ConfigTetoBancoHoras | null | undefined,
  hoje: string,
  ignorarData?: string
): DivisaoCreditoNoTeto {
  const e50 = Math.max(0, Math.trunc(Number(extra50Min)) || 0);
  const e100 = Math.max(0, Math.trunc(Number(extra100Min)) || 0);
  const total = e50 + e100;

  const tetoInformado = Number(config?.saldo_maximo_horas);
  const tetoMin = Number.isFinite(tetoInformado) && tetoInformado > 0 ? Math.round(tetoInformado * 60) : null;

  const prazoInformado = Number(config?.prazo_meses);
  const prazoMeses =
    Number.isFinite(prazoInformado) && prazoInformado > 0 ? Math.trunc(prazoInformado) : PRAZO_PADRAO_MESES;
  const referencia = (hoje ?? '').slice(0, 10);
  const dataIgnorada = (ignorarData ?? '').slice(0, 10);

  const isoDe = (l: LancamentoBancoHoras) => String(l.data ?? '').slice(0, 10);
  const ordenados = lancamentos
    .filter((l) => !dataIgnorada || isoDe(l) !== dataIgnorada)
    .slice()
    .sort((a, b) => isoDe(a).localeCompare(isoDe(b)));

  const creditos: { horas: number; venceEm: string; vencido: boolean }[] = [];
  const debitos: number[] = [];
  for (const l of ordenados) {
    const horas = parsePgIntervalToHours(l.horas);
    if (!horas) continue;
    if (l.tipo === 'credito') {
      creditos.push({ horas, venceEm: somarMeses(isoDe(l), prazoMeses), vencido: false });
    } else {
      debitos.push(horas);
    }
  }

  for (const debito of debitos) {
    let restante = debito;
    for (const credito of creditos) {
      if (restante <= 0) break;
      if (credito.horas <= 0) continue;
      const consumido = Math.min(credito.horas, restante);
      credito.horas = Number((credito.horas - consumido).toFixed(4));
      restante = Number((restante - consumido).toFixed(4));
    }
  }

  for (const credito of creditos) {
    credito.vencido = Boolean(referencia) && Boolean(credito.venceEm) && credito.venceEm < referencia;
  }

  const vigenteHoras = creditos.filter((c) => !c.vencido && c.horas > 0).reduce((t, c) => t + c.horas, 0);
  const saldoVigenteMin = Math.max(0, Math.round(vigenteHoras * 60));

  const cabeMin = tetoMin === null ? total : Math.max(tetoMin - saldoVigenteMin, 0);
  const bancoTotalMin = Math.min(total, cabeMin);
  const [banco50Min, banco100Min] = distribuir(bancoTotalMin, e50, e100);

  return {
    banco50Min,
    banco100Min,
    pago50Min: e50 - banco50Min,
    pago100Min: e100 - banco100Min,
    bancoTotalMin: banco50Min + banco100Min,
    saldoVigenteMin,
    tetoMin,
  };
}

/**
 * O que o dia entrega ao banco e o que fica a pagar na folha. Sem acordo de
 * banco de horas (`bancoAtivo` falso — não há linha em `banco_horas_config`, ou
 * ela não tem `acordo_tipo`) o teto NÃO é consultado: todo o extra continua a
 * pagar, exatamente como antes da etapa 125.
 */
export function resolverExtraDoDia(
  bancoAtivo: boolean,
  extra50Min: number,
  extra100Min: number,
  lancamentos: readonly LancamentoBancoHoras[],
  config: ConfigTetoBancoHoras | null | undefined,
  hoje: string,
  ignorarData?: string
): { banco50Min: number; banco100Min: number; pago50Min: number; pago100Min: number } {
  if (!bancoAtivo) {
    return { banco50Min: extra50Min, banco100Min: extra100Min, pago50Min: extra50Min, pago100Min: extra100Min };
  }
  const d = dividirCreditoNoTeto(extra50Min, extra100Min, lancamentos, config, hoje, ignorarData);
  return { banco50Min: d.banco50Min, banco100Min: d.banco100Min, pago50Min: d.pago50Min, pago100Min: d.pago100Min };
}
