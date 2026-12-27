// Cálculos de rescisão, provisões e encargos
//
// QA 185: as cópias de regra de rescisão saíram daqui — quem roda de verdade:
// multa FGTS 40%/20%, aviso indenizado e multa do art. 477 -> `calcularRescisao`
// em `@/utils/rescisaoCalc` (motor único, campos `multaFGTS`/`avisoIndenizado`/
// `multa477`); provisões de férias e 13º -> edge `calcular-provisoes`
// (`replace_monthly_provisions`); margem consignável -> `MARGEM_CONSIGNAVEL_TELA`
// em `NewLoanDialog.tsx` + trigger `trg_consignado_valida_margem`.
// `calcularPLR` FICA: não há par vivo (nenhuma tela, folha ou edge calcula PLR).
import { parcelaSeguroDesemprego } from '../../supabase/functions/_shared/seguroDesemprego';
import { salarioMinimo, tabelaPlr, type Referencia } from './tabelas';
import { calcularINSS, calcularIRRF, calcularFGTS } from './impostos';
import { calcularRescisaoCore } from '@/utils/rescisaoCalc';
import { roundCents, truncCents } from '@/lib/money';

export type TipoRescisao =
  | 'sem_justa_causa'
  | 'com_justa_causa'
  | 'justa_causa'
  | 'pedido_demissao'
  | 'acordo_mutuo'
  | 'culpa_reciproca'
  | 'termino_contrato'
  | 'falecimento';

// Etapa 117: verbas arredondam half-up; encargos continuam truncando.
const round2 = roundCents;
const trunc2 = truncCents;

/**
 * @deprecated Use `calcularRescisao` de `@/utils/rescisaoCalc` — motor único.
 * Shim de compatibilidade que delega ao motor único (mesma saída) e remapeia
 * os nomes históricos dos campos. Mantido porque consumidores legados usam
 * este shape; não contém mais lógica própria de cálculo.
 */
export function calcularRescisao(params: {
  salarioBase: number;
  dataAdmissao: string;
  dataDesligamento: string;
  tipoRescisao: TipoRescisao;
  saldoFGTS?: number;
  feriasVencidas?: boolean;
  avisoTrabalhado?: boolean;
  dependentes?: number;
  diasAvisoNaoCumpridos?: number;
  dataFimContrato?: string;
  terminoIniciativa?: 'empregador' | 'empregado' | 'natural';
  dataPagamento?: string;
}) {
  const r = calcularRescisaoCore({
    salario: params.salarioBase,
    dataAdmissao: params.dataAdmissao,
    dataDesligamento: params.dataDesligamento,
    tipo: params.tipoRescisao,
    avisoTrabalhado: params.avisoTrabalhado ?? false,
    feriasVencidas: params.feriasVencidas ?? false,
    saldoFGTS: params.saldoFGTS ?? 0,
    dependentes: params.dependentes ?? 0,
    diasAvisoNaoCumpridos: params.diasAvisoNaoCumpridos,
    dataFimContrato: params.dataFimContrato,
    terminoIniciativa: params.terminoIniciativa,
    dataPagamento: params.dataPagamento,
  });

  return {
    saldoSalario: r.saldoSalario,
    decimo13Proporcional: r.decimoTerceiro,
    feriasProporcional: r.feriasProporcionais,
    tercoFeriasProporcional: round2(r.feriasProporcionais / 3),
    feriasVencidas: r.feriasVencidas,
    tercoFeriasVencidas: round2(r.feriasVencidas / 3),
    avisoPrevio: r.avisoIndenizado,
    diasAvisoPrevio: r.diasAviso,
    descontoAvisoPrevio: r.descontoAvisoPrevio,
    indenizacaoArt479: r.indenizacaoArt479,
    indenizacaoArt480: r.indenizacaoArt480,
    multa477: r.multa477,
    fgtsRescisao: r.fgtsRescisao,
    multaFGTS: r.multaFGTS,
    totalBruto: r.totalProventos,
    inss: r.inss,
    irrf: r.irrf,
    totalLiquido: r.totalLiquido,
  };
}

/** `data` = data do desligamento. `valorParcela` é nulo enquanto a tabela da data não é publicada. */
export function calcularSeguroDesemprego(ultimosSalarios: number[], mesesVinculo = 0, data: Referencia) {
  if (!ultimosSalarios.length) return { valorParcela: salarioMinimo(data), parcelas: 3 };
  const media = ultimosSalarios.reduce((a, b) => a + b, 0) / ultimosSalarios.length;
  const ref = mesesVinculo > 0 ? mesesVinculo : ultimosSalarios.length;
  return { valorParcela: parcelaSeguroDesemprego(media, data), parcelas: ref >= 24 ? 5 : ref >= 12 ? 4 : 3 };
}

export function calcularEncargos(
  salarioBase: number,
  percentualRAT = 0.03,
  percentualTerceiros = 0.058,
  competencia: Referencia
) {
  const inssEmpregado = calcularINSS(salarioBase, competencia);
  const irrfEmpregado = calcularIRRF(salarioBase, 0, 0, false, competencia);
  const fgts = calcularFGTS(salarioBase);

  const inssPatronal = Math.trunc(salarioBase * 0.2 * 100) / 100;
  const rat = Math.trunc(salarioBase * percentualRAT * 100) / 100;
  const terceiros = Math.trunc(salarioBase * percentualTerceiros * 100) / 100;

  const totalEncargosPatronais = Math.trunc((inssPatronal + rat + terceiros + fgts) * 100) / 100;
  const custoMensalTotal = Math.trunc((salarioBase + totalEncargosPatronais) * 100) / 100;

  return {
    inssEmpregado,
    irrfEmpregado,
    fgts,
    inssPatronal,
    rat,
    terceiros,
    totalEncargosPatronais,
    custoMensalTotal,
  };
}

export function calcularProRata(salarioBase: number, diasTrabalhados: number): number {
  return round2((salarioBase / 30) * diasTrabalhados);
}

/** `competencia` = mês do pagamento; `valor` = tudo que a pessoa recebeu de PLR no ano. */
export function calcularPLR(valor: number, competencia: Referencia) {
  let irrf = 0;
  for (const faixa of tabelaPlr(competencia)) {
    if (valor <= faixa.limite) {
      irrf = Math.max(0, Math.trunc((valor * faixa.aliquota - faixa.deducao) * 100) / 100);
      break;
    }
  }
  return { bruto: round2(valor), irrf, liquido: round2(valor - irrf) };
}
