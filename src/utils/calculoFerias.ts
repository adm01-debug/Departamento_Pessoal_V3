import { calcularFerias as coreCalcularFerias } from '@/calculators/beneficios';
import { avisoProvisorio, conferirTabelas, type Referencia } from '@/calculators/tabelas';

export interface CalculoFeriasParams {
  salarioBase: number;
  diasFerias: number;
  diasAbono?: number;
  dependentesIrrf?: number;
  /** Período aquisitivo em dobra (art. 137 CLT) — vem de `periodos_aquisitivos.em_dobra`. */
  emDobra?: boolean;
  /** Competência ('AAAA-MM') da tabela de INSS/IRRF. A edge `calcular-ferias` usa o mês corrente. */
  competencia: Referencia;
}

export interface CalculoFeriasResult {
  valorFerias: number;
  tercoConstitucional: number;
  valorAbono: number;
  tercoAbono: number;
  emDobra: boolean;
  dobraFerias: number;
  dobraTerco: number;
  feriasPagas: number;
  tercoPago: number;
  bruto: number;
  inss: number;
  irrf: number;
  liquido: number;
  /** Tabelas oficiais que ainda não saíram; o valor usa a última publicada. */
  tabelasProvisorias?: string[];
}

export const calculoFerias = {
  calcular: ({
    salarioBase,
    diasFerias,
    diasAbono = 0,
    dependentesIrrf = 0,
    emDobra = false,
    competencia,
  }: CalculoFeriasParams): CalculoFeriasResult => {
    // Abono pecuniário no máximo 10 dias
    const diasAbonoEfetivo = Math.min(diasAbono, 10);
    const resultado = coreCalcularFerias(
      salarioBase,
      diasFerias,
      diasAbonoEfetivo,
      dependentesIrrf,
      emDobra,
      competencia
    ) as CalculoFeriasResult;
    const tabelasProvisorias = conferirTabelas(competencia, ['INSS', 'IRRF']);
    return tabelasProvisorias.length > 0 ? { ...resultado, tabelasProvisorias } : resultado;
  },
};

export interface FeriasCalcView {
  ferias_brutas?: number;
  terco_constitucional?: number;
  abono_pecuniario?: number;
  inss?: number;
  irrf?: number;
  liquido?: number;
  aviso_provisorio?: string;
}

/**
 * Normaliza os dois formatos de retorno do cálculo de férias (camelCase do
 * `calculoFerias.calcular` local, snake_case da edge `calcular-ferias`) para
 * as chaves que o card de resultado da tela realmente lê.
 */
export const toFeriasCalcView = (r: Record<string, unknown>): FeriasCalcView => {
  // A edge devolve `tabelas_provisorias`; o cálculo local, `tabelasProvisorias`.
  const provisorias = (r.tabelas_provisorias ?? r.tabelasProvisorias) as string[] | undefined;
  return {
    ferias_brutas: (r.valor_ferias ?? r.valorFerias) as number | undefined,
    terco_constitucional: (r.terco_constitucional ?? r.tercoConstitucional) as number | undefined,
    abono_pecuniario: (r.valor_abono ?? r.valorAbono) as number | undefined,
    inss: r.inss as number | undefined,
    irrf: r.irrf as number | undefined,
    liquido: r.liquido as number | undefined,
    ...(provisorias?.length ? { aviso_provisorio: avisoProvisorio(provisorias) } : {}),
  };
};
