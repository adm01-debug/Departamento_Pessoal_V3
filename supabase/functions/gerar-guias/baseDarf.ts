// De onde saem os valores das guias: só da folha encerrada.
//
// Etapa 107 (RN-03) já tirava a DARF da folha; INSS e FGTS ainda somavam o salário
// do cadastro, sem hora extra, faltas, férias nem comissão, e sem quem estava de
// férias. Guia é dinheiro que vai para o governo: sem folha encerrada não há guia,
// nem por estimativa.

/** Folha que não muda mais: encerrada ou já paga. */
export function folhaEncerrada(status: string | null | undefined): boolean {
  return status === 'fechada' || status === 'paga';
}

type Valor = number | string | null | undefined;
export interface ItemDaFolha {
  total_proventos?: Valor;
  inss_mes?: Valor;
  irrf_mes?: Valor;
  fgts_mes?: Valor;
  detalhes?: { baseInss?: Valor; detalheEventos?: Array<{ codigo?: string; valor?: Valor }> } | null;
}

/** Tudo em centavos. */
export interface BaseDasGuias {
  pessoas: number;
  bruto: bigint;
  /** Salário de contribuição, sem teto: é sobre ele que a empresa paga (Lei 8.212/1991, art. 22). */
  baseInss: bigint;
  inssEmpregado: bigint;
  irrf: bigint;
  fgts: bigint;
  /** Cotas pagas junto com o salário, compensadas no recolhimento (Lei 8.213/1991, art. 68). */
  salarioFamilia: bigint;
}

export class FolhaSemBaseError extends Error {
  readonly code = 'FOLHA_SEM_BASE';
  constructor(quantos: number) {
    super(
      `Guia não gerada: ${quantos} pessoa(s) desta folha sem a base de INSS gravada. ` +
        'Reabra a folha, recalcule e feche de novo.'
    );
    this.name = 'FolhaSemBaseError';
  }
}

const cents = (v: Valor) => BigInt(Math.round((Number(v ?? 0) || 0) * 100));

export const BASE_VAZIA: BaseDasGuias = {
  pessoas: 0, bruto: 0n, baseInss: 0n, inssEmpregado: 0n, irrf: 0n, fgts: 0n, salarioFamilia: 0n,
};

/** Soma um lote de `folha_itens` ao que já foi somado. */
export function somarItens(antes: BaseDasGuias, itens: ItemDaFolha[]): BaseDasGuias {
  const semBase = itens.filter((i) => i.detalhes?.baseInss === undefined || i.detalhes.baseInss === null).length;
  if (semBase > 0) throw new FolhaSemBaseError(semBase);
  return itens.reduce<BaseDasGuias>((t, i) => ({
    pessoas: t.pessoas + 1,
    bruto: t.bruto + cents(i.total_proventos),
    baseInss: t.baseInss + cents(i.detalhes!.baseInss),
    inssEmpregado: t.inssEmpregado + cents(i.inss_mes),
    irrf: t.irrf + cents(i.irrf_mes),
    fgts: t.fgts + cents(i.fgts_mes),
    salarioFamilia: (i.detalhes!.detalheEventos ?? [])
      .filter((e) => e.codigo === '1010')
      .reduce((s, e) => s + cents(e.valor), t.salarioFamilia),
  }), antes);
}

export interface AliquotasBp { inssPatronal: bigint; rat: bigint; terceiros: bigint }

/** GPS: parte do empregado + parte da empresa − salário-família já pago. */
export function valoresDaGps(base: BaseDasGuias, aliquotas: AliquotasBp) {
  const parte = (bp: bigint) => (base.baseInss * bp) / 10_000n;
  const patronal = parte(aliquotas.inssPatronal);
  const rat = parte(aliquotas.rat);
  const terceiros = parte(aliquotas.terceiros);
  const total = base.inssEmpregado + patronal + rat + terceiros - base.salarioFamilia;
  return { empregado: base.inssEmpregado, patronal, rat, terceiros, salarioFamilia: base.salarioFamilia, total: total > 0n ? total : 0n };
}
