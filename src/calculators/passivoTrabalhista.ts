// Passivo trabalhista por colaborador — fonte única da página "Passivo
// Trabalhista" e do cartão do painel inicial (antes cada tela tinha a sua fórmula).
import { addDays, addMonths, differenceInDays } from 'date-fns';
import { avosMesCivil } from '../../supabase/functions/_shared/avos';
import { parseDateLocalISO } from '@/utils/dateLocal';
import { calcularAvos } from '@/utils/rescisaoCalc';

const DIAS_FERIAS_POR_AVO = 2.5; // 30 dias ÷ 12 avos (CLT arts. 130 e 146)
const TERCO = 1 / 3;
const ALIQ_FGTS = 0.08;
const MULTA_FGTS = 0.4;
const ALIQ_INSS = 0.2;

export interface FeriasDoColaborador {
  data_fim: string;
  status: string | null;
}

export interface PassivoColaborador {
  /** Início do período aquisitivo mais antigo ainda não gozado. */
  inicioPeriodo: Date;
  vencimento: Date;
  /** Dias corridos desde que o período aquisitivo se completou (0 se em curso). */
  diasVencidos: number;
  diasDevidos: number;
  ferias: number;
  terco: number;
  decimoTerceiro: number;
  fgtsFerias: number;
  fgts13: number;
  multaFgts: number;
  inssPatronal: number;
  total: number;
}

const STATUS_GOZO_SE_ENCERRADA = new Set(['aprovada', 'agendada', 'em_gozo']);

/**
 * Fim das últimas férias já gozadas. Conta a concluída e também a aprovada cujo
 * período já terminou: o status nem sempre é atualizado depois do gozo, e
 * ignorá-la cobraria de novo anos de férias já tirados.
 */
function fimUltimasFerias(ferias: FeriasDoColaborador[], hoje: Date): Date | null {
  let ultima: Date | null = null;
  for (const f of ferias) {
    const fim = parseDateLocalISO(f.data_fim);
    if (!fim) continue;
    const gozada =
      f.status === 'concluida' || (STATUS_GOZO_SE_ENCERRADA.has(f.status ?? '') && differenceInDays(hoje, fim) > 0);
    if (gozada && (!ultima || fim > ultima)) ultima = fim;
  }
  return ultima;
}

/** `null` quando faltam salário ou data de admissão: não há o que provisionar. */
export function calcularPassivoColaborador(params: {
  salario: number;
  dataAdmissao: string | null | undefined;
  ferias: FeriasDoColaborador[];
  hoje: Date;
}): PassivoColaborador | null {
  const { salario, ferias: listaFerias, hoje } = params;
  const admissao = parseDateLocalISO(params.dataAdmissao);
  if (!(salario > 0) || !admissao || admissao > hoje) return null;

  const fim = fimUltimasFerias(listaFerias, hoje);
  const inicioPeriodo = fim ? addDays(fim, 1) : admissao;
  const vencimento = addMonths(inicioPeriodo, 12);

  // 12 avos = 30 dias: cada período completo vale 30 dias e o período em curso,
  // 2,5 dias por mês trabalhado.
  const diasDevidos = calcularAvos(inicioPeriodo, hoje) * DIAS_FERIAS_POR_AVO;
  const ferias = (salario / 30) * diasDevidos;
  const terco = ferias * TERCO;

  const inicioAno = new Date(hoje.getFullYear(), 0, 1);
  const meses13 = avosMesCivil(admissao > inicioAno ? admissao : inicioAno, hoje);
  const decimoTerceiro = salario * (meses13 / 12);

  const fgtsFerias = (ferias + terco) * ALIQ_FGTS;
  const fgts13 = decimoTerceiro * ALIQ_FGTS;
  const multaFgts = (fgtsFerias + fgts13) * 12 * MULTA_FGTS;
  const inssPatronal = (ferias + terco + decimoTerceiro) * ALIQ_INSS;

  return {
    inicioPeriodo,
    vencimento,
    diasVencidos: Math.max(0, differenceInDays(hoje, vencimento)),
    diasDevidos,
    ferias,
    terco,
    decimoTerceiro,
    fgtsFerias,
    fgts13,
    multaFgts,
    inssPatronal,
    total: ferias + terco + decimoTerceiro + fgtsFerias + fgts13 + multaFgts + inssPatronal,
  };
}
