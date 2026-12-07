/**
 * folha-paga-0020 (C34) — avos do 13o proporcionais mês a mês.
 *
 * Regra legal: cada mês em que o trabalhador esteve à disposição por 15 dias ou
 * mais vale 1/12; menos de 15 dias não vale avo nenhum.
 *
 * O que estava errado antes desta função:
 *  - o afastamento era somado em dias no ano inteiro e dividido por 15, então
 *    14 dias em janeiro + 14 dias em fevereiro (nenhum mês perdeu avo) tirava
 *    um avo inteiro do trabalhador;
 *  - o mês do desligamento não era considerado, então quem saía dia 20 de
 *    dezembro perdia o avo de dezembro.
 */

export function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

export interface PeriodoAvo {
  /** Ano de referência do 13o. */
  ano: number;
  /** Início do vínculo no ano (admissão ou 1º de janeiro). */
  inicio: { ano: number; mes: number; dia: number };
  /** Fim do vínculo no ano (desligamento ou 31 de dezembro). Nulo = sem desligamento. */
  desligamento: { ano: number; mes: number; dia: number } | null;
  /**
   * Dias afastados sem remuneração, por mês ('MM' de 1 a 12). Esses dias são
   * somados aos dias de vínculo do mês antes do teste dos 15 dias.
   */
  diasAfastamentoPorMes?: Record<number, number>;
}

/**
 * Devolve quantos avos o ano vale e o detalhe por mês, para auditoria e para
 * o holerite conseguir justificar o número.
 */
export function avos13DoAno(p: PeriodoAvo): { avos: number; porMes: Record<number, number> } {
  const porMes: Record<number, number> = {};
  const inicioMes = p.inicio.ano === p.ano ? p.inicio.mes : 1;
  const inicioDia = p.inicio.ano === p.ano ? p.inicio.dia : 1;
  const fimMes = p.desligamento && p.desligamento.ano === p.ano ? p.desligamento.mes : 12;
  const fimDia = p.desligamento && p.desligamento.ano === p.ano ? p.desligamento.dia : 31;

  for (let mes = 1; mes <= 12; mes++) {
    const total = diasNoMes(p.ano, mes);
    let diasVinculo: number;
    if (mes < inicioMes || mes > fimMes) diasVinculo = 0;
    else {
      const de = mes === inicioMes ? inicioDia : 1;
      const ate = mes === fimMes ? Math.min(fimDia, total) : total;
      diasVinculo = Math.max(0, ate - de + 1);
    }
    // As chaves de um Record numerico em JS/TS sao sempre strings ('1', '02'...),
    // por isso a leitura normaliza em vez de usar p.diasAfastamentoPorMes[mes].
    const bruto: Record<string, number> = p.diasAfastamentoPorMes ?? {};
    const afastado = Math.max(0, Number(bruto[String(mes)] ?? 0) || 0);
    const diasValidos = Math.max(0, diasVinculo - afastado);
    porMes[mes] = diasValidos >= 15 ? 1 : 0;
  }

  const avos = Object.values(porMes).reduce((a, b) => a + b, 0);
  return { avos, porMes };
}
