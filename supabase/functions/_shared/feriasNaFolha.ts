<<<<<<< HEAD
// Férias na folha do mês, o mesmo cálculo na tela e na função.
//
// O recibo de férias paga tudo antes do descanso (CLT, art. 145). Na folha:
//  1. o salário perde os dias de férias que caem no mês;
//  2. férias e 1/3 entram na parte do mês, porque INSS e FGTS são do mês a que as
//     férias se referem, mesmo pagas antes (Decreto 3.048/1999, art. 214, §14);
//  3. o que o recibo já pagou sai como desconto, para não pagar duas vezes;
//  4. o INSS é um só no mês, menos o que o recibo já descontou; o IRRF das férias é
//     separado do IRRF do salário (Decreto 9.580/2018, art. 682).
// Férias que atravessam dois meses são divididas pelos dias; a soma fecha no centavo.
// Abono, 1ª parcela do 13º e IRRF do recibo ficam no mês em que as férias começam.
import { roundCents, somaCents } from './money.ts';

export const FERIAS_FOLHA_SELECT =
  'colaborador_id, data_inicio, data_fim, dias_gozo, status, cancelado, valor_ferias, valor_terco, valor_abono, valor_terco_abono, descontos_inss, descontos_irrf, valor_adiantamento_13, pagamento_confirmado_em';

type Valor = number | string | null | undefined;
export interface FeriasRegistro {
  colaborador_id: string;
  data_inicio: string;
  data_fim: string;
  dias_gozo?: number | null;
  status: string | null;
  cancelado?: boolean | null;
  valor_ferias?: Valor;
  valor_terco?: Valor;
  valor_abono?: Valor;
  valor_terco_abono?: Valor;
  descontos_inss?: Valor;
  descontos_irrf?: Valor;
  valor_adiantamento_13?: Valor;
  pagamento_confirmado_em?: string | null;
}

export interface EventoFerias {
  codigo: string;
  descricao: string;
  tipo: 'provento' | 'desconto';
  valor: number;
  incideInss: boolean;
  incideIrrf: boolean;
  incideFgts: boolean;
}

export interface FeriasNoMes {
  /** Dias de férias dentro do mês. */
  dias: number;
  /** INSS e IRRF que o recibo já descontou, na parte deste mês. */
  inss: number;
  irrf: number;
  eventos: EventoFerias[];
  /** Há pedido de férias no mês sem aprovação: o salário foi calculado cheio. */
  semAprovacao: boolean;
  /** Recibo descontado como pago, mas sem o pagamento registrado. */
  semPagamento: boolean;
}

/** Férias concedidas sem o recibo calculado por inteiro: a folha não sabe o que descontar. */
export class FeriasSemReciboError extends Error {
  readonly code = 'FERIAS_SEM_RECIBO';
  constructor(quantas: number, competencia: string) {
    super(
      `Folha não calculada: ${quantas} férias de ${competencia.slice(5, 7)}/${competencia.slice(0, 4)} ` +
        'sem o recibo calculado (valor ou INSS). Calcule o recibo em Férias e repita.'
    );
    this.name = 'FeriasSemReciboError';
  }
}

const CONCEDIDAS = ['aprovada', 'agendada', 'em_gozo', 'concluida'];
const EM_PEDIDO = ['solicitada', 'em_analise', 'pendente_aprovacao'];
const DIA = 86_400_000;
const dia = (data: string) => Date.parse(`${data.slice(0, 10)}T00:00:00Z`) / DIA;
const num = (v: Valor) => Number(v ?? 0) || 0;

/** Primeiro e último dia do mês, contados em dias corridos. */
function limites(competencia: string): [number, number] {
  const [ano, mes] = competencia.split('-').map(Number);
  return [Date.UTC(ano, mes - 1, 1) / DIA, Date.UTC(ano, mes, 0) / DIA];
}
function mesSeguinte(competencia: string): string {
  const [ano, mes] = competencia.split('-').map(Number);
  return new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 7);
}
/** `dias_gozo` manda: há registro antigo em que `data_fim` é o dia da volta. */
const duracao = (f: FeriasRegistro) => num(f.dias_gozo) || dia(f.data_fim) - dia(f.data_inicio) + 1;

function diasDentro(f: FeriasRegistro, competencia: string): number {
  const [primeiro, ultimo] = limites(competencia);
  const inicio = dia(f.data_inicio);
  return Math.max(0, Math.min(ultimo, inicio + duracao(f) - 1) - Math.max(primeiro, inicio) + 1);
}

/** Dias trabalhados no mês. Mês curto conta 30: o mês de férias não paga menos que o salário. */
export function diasTrabalhados(competencia: string, diasFerias: number): number {
  const [primeiro, ultimo] = limites(competencia);
  return Math.max(0, Math.max(30, ultimo - primeiro + 1) - diasFerias);
}

/** Salário dos dias trabalhados, 1/30 por dia. */
export function salarioSemFerias(salario: number, competencia: string, diasFerias: number): number {
  return diasFerias > 0 ? roundCents((salario / 30) * diasTrabalhados(competencia, diasFerias)) : salario;
}

/** A parte do recibo que pertence ao mês. */
function parteDoMes(f: FeriasRegistro, competencia: string) {
  const total = duracao(f);
  let antes = 0;
  let irrfRestante = num(f.descontos_irrf);
  for (let mes = f.data_inicio.slice(0, 7); antes < total; mes = mesSeguinte(mes)) {
    const dias = diasDentro(f, mes);
    const cota = (v: Valor) =>
      roundCents(roundCents((num(v) * (antes + dias)) / total) - roundCents((num(v) * antes) / total));
    const primeiro = antes === 0;
    const ferias = cota(f.valor_ferias);
    const terco = cota(f.valor_terco);
    const abono = primeiro ? num(f.valor_abono) : 0;
    const tercoAbono = primeiro ? num(f.valor_terco_abono) : 0;
    const inss = cota(f.descontos_inss);
    const antesDoIrrf = roundCents(somaCents([ferias, terco, abono, tercoAbono]) - inss);
    const irrf = Math.max(0, Math.min(irrfRestante, antesDoIrrf));
    irrfRestante = roundCents(irrfRestante - irrf);
    if (mes === competencia) {
      const parcela13 = primeiro ? num(f.valor_adiantamento_13) : 0;
      return { dias, ferias, terco, abono, tercoAbono, inss, irrf, pago: roundCents(antesDoIrrf - irrf), parcela13 };
    }
    antes += dias;
  }
  return null;
}

/** O que a folha grava em `folha_itens.detalhes.ferias`, para a tela avisar. */
export const marcaFerias = ({ dias, semAprovacao, semPagamento }: FeriasNoMes) => ({ dias, semAprovacao, semPagamento });

/** Junta as férias da empresa por pessoa. Só entram as que tocam o mês. */
export function feriasDoMes(registros: FeriasRegistro[], competencia: string): Map<string, FeriasNoMes> {
  const porPessoa = new Map<string, FeriasNoMes>();
  let semRecibo = 0;
  for (const f of registros) {
    if (f.cancelado === true || diasDentro(f, competencia) === 0) continue;
    const status = f.status ?? 'solicitada';
    const concedida = CONCEDIDAS.includes(status);
    if (!concedida && !EM_PEDIDO.includes(status)) continue;
    const r: FeriasNoMes = porPessoa.get(f.colaborador_id) ?? {
      dias: 0,
      inss: 0,
      irrf: 0,
      eventos: [],
      semAprovacao: false,
      semPagamento: false,
    };
    porPessoa.set(f.colaborador_id, r);
    if (!concedida) {
      r.semAprovacao = true;
      continue;
    }
    // Férias sempre têm INSS: sem ele o recibo ficou pela metade, e o líquido sairia negativo.
    if (num(f.valor_ferias) <= 0 || num(f.descontos_inss) <= 0) {
      semRecibo += 1;
      continue;
    }
    const p = parteDoMes(f, competencia.slice(0, 7))!;
    r.dias += p.dias;
    r.inss = somaCents([r.inss, p.inss]);
    r.irrf = somaCents([r.irrf, p.irrf]);
    r.semPagamento ||= !f.pagamento_confirmado_em;
    const linha = (codigo: string, descricao: string, valor: number, bases = '') => {
      if (valor <= 0) return;
      r.eventos.push({
        codigo,
        descricao,
        tipo: /^(5|1054|1055)/.test(codigo) ? 'desconto' : 'provento',
        valor,
        incideInss: bases.includes('I'),
        incideIrrf: false,
        incideFgts: bases.includes('F'),
      });
    };
    linha('1050', `Férias (${p.dias} dias)`, p.ferias, 'IF');
    linha('1051', '1/3 Constitucional Férias', p.terco, 'IF');
    linha('1052', 'Abono Pecuniário', p.abono);
    linha('1053', '1/3 sobre Abono', p.tercoAbono);
    linha('1056', '1ª parcela do 13º paga com as férias', p.parcela13, 'F');
    linha('1054', 'INSS Férias (descontado no recibo)', p.inss);
    linha('1055', 'IRRF Férias (descontado no recibo)', p.irrf);
    linha('5018', 'Férias já pagas no recibo', p.pago);
    linha('5019', '1ª parcela do 13º já paga com as férias', p.parcela13);
  }
  if (semRecibo > 0) throw new FeriasSemReciboError(semRecibo, competencia);
  return porPessoa;
}
||||||| 451674af61
=======
// Férias na folha do mês, o mesmo cálculo na tela e na função.
//
// O recibo de férias paga tudo antes do descanso (CLT, art. 145). Na folha:
//  1. o salário perde os dias de férias que caem no mês;
//  2. férias e 1/3 entram na parte do mês, porque INSS e FGTS são do mês a que as
//     férias se referem, mesmo pagas antes (Decreto 3.048/1999, art. 214, §14);
//  3. o que o recibo já pagou sai como desconto, para não pagar duas vezes;
//  4. o INSS é um só no mês, menos o que o recibo já descontou; o IRRF das férias é
//     separado do IRRF do salário (Decreto 9.580/2018, art. 682).
// Férias que atravessam dois meses são divididas pelos dias; a soma fecha no centavo.
// Abono, 1ª parcela do 13º e IRRF do recibo ficam no mês em que as férias começam.
import { roundCents, somaCents } from './money.ts';
import { dobraForaDoInss } from './tabelasLegais.ts';

export const FERIAS_FOLHA_SELECT =
  'colaborador_id, data_inicio, data_fim, dias_gozo, status, cancelado, valor_ferias, valor_terco, valor_abono, valor_terco_abono, descontos_inss, descontos_irrf, valor_adiantamento_13, pagamento_confirmado_em, periodo:periodos_aquisitivos!ferias_periodo_aquisitivo_id_fkey(em_dobra)';

type Valor = number | string | null | undefined;
export interface FeriasRegistro {
  colaborador_id: string;
  data_inicio: string;
  data_fim: string;
  dias_gozo?: number | null;
  status: string | null;
  cancelado?: boolean | null;
  valor_ferias?: Valor;
  valor_terco?: Valor;
  valor_abono?: Valor;
  valor_terco_abono?: Valor;
  descontos_inss?: Valor;
  descontos_irrf?: Valor;
  valor_adiantamento_13?: Valor;
  pagamento_confirmado_em?: string | null;
  periodo?: { em_dobra?: boolean | null } | null;
}

export interface EventoFerias {
  codigo: string;
  descricao: string;
  tipo: 'provento' | 'desconto';
  valor: number;
  incideInss: boolean;
  incideIrrf: boolean;
  incideFgts: boolean;
}

export interface FeriasNoMes {
  /** Dias de férias dentro do mês. */
  dias: number;
  /** INSS e IRRF que o recibo já descontou, na parte deste mês. */
  inss: number;
  irrf: number;
  eventos: EventoFerias[];
  /** Há pedido de férias no mês sem aprovação: o salário foi calculado cheio. */
  semAprovacao: boolean;
  /** Recibo descontado como pago, mas sem o pagamento registrado. */
  semPagamento: boolean;
}

/** Férias concedidas sem o recibo calculado por inteiro: a folha não sabe o que descontar. */
export class FeriasSemReciboError extends Error {
  readonly code = 'FERIAS_SEM_RECIBO';
  constructor(quantas: number, competencia: string) {
    super(
      `Folha não calculada: ${quantas} férias de ${competencia.slice(5, 7)}/${competencia.slice(0, 4)} ` +
        'sem o recibo calculado (valor ou INSS). Calcule o recibo em Férias e repita.'
    );
    this.name = 'FeriasSemReciboError';
  }
}

const CONCEDIDAS = ['aprovada', 'agendada', 'em_gozo', 'concluida'];
const EM_PEDIDO = ['solicitada', 'em_analise', 'pendente_aprovacao'];
const DIA = 86_400_000;
const dia = (data: string) => Date.parse(`${data.slice(0, 10)}T00:00:00Z`) / DIA;
const num = (v: Valor) => Number(v ?? 0) || 0;

/** Primeiro e último dia do mês, contados em dias corridos. */
function limites(competencia: string): [number, number] {
  const [ano, mes] = competencia.split('-').map(Number);
  return [Date.UTC(ano, mes - 1, 1) / DIA, Date.UTC(ano, mes, 0) / DIA];
}
function mesSeguinte(competencia: string): string {
  const [ano, mes] = competencia.split('-').map(Number);
  return new Date(Date.UTC(ano, mes, 1)).toISOString().slice(0, 7);
}
/** `dias_gozo` manda: há registro antigo em que `data_fim` é o dia da volta. */
const duracao = (f: FeriasRegistro) => num(f.dias_gozo) || dia(f.data_fim) - dia(f.data_inicio) + 1;

function diasDentro(f: FeriasRegistro, competencia: string): number {
  const [primeiro, ultimo] = limites(competencia);
  const inicio = dia(f.data_inicio);
  return Math.max(0, Math.min(ultimo, inicio + duracao(f) - 1) - Math.max(primeiro, inicio) + 1);
}

/** Dias trabalhados no mês. Mês curto conta 30: o mês de férias não paga menos que o salário. */
export function diasTrabalhados(competencia: string, diasFerias: number): number {
  const [primeiro, ultimo] = limites(competencia);
  return Math.max(0, Math.max(30, ultimo - primeiro + 1) - diasFerias);
}

/** Salário dos dias trabalhados, 1/30 por dia. */
export function salarioSemFerias(salario: number, competencia: string, diasFerias: number): number {
  return diasFerias > 0 ? roundCents((salario / 30) * diasTrabalhados(competencia, diasFerias)) : salario;
}

/** A parte do recibo que pertence ao mês. */
function parteDoMes(f: FeriasRegistro, competencia: string) {
  const total = duracao(f);
  let antes = 0;
  let irrfRestante = num(f.descontos_irrf);
  for (let mes = f.data_inicio.slice(0, 7); antes < total; mes = mesSeguinte(mes)) {
    const dias = diasDentro(f, mes);
    const cota = (v: Valor) =>
      roundCents(roundCents((num(v) * (antes + dias)) / total) - roundCents((num(v) * antes) / total));
    const primeiro = antes === 0;
    const ferias = cota(f.valor_ferias);
    const terco = cota(f.valor_terco);
    const abono = primeiro ? num(f.valor_abono) : 0;
    const tercoAbono = primeiro ? num(f.valor_terco_abono) : 0;
    const inss = cota(f.descontos_inss);
    const antesDoIrrf = roundCents(somaCents([ferias, terco, abono, tercoAbono]) - inss);
    const irrf = Math.max(0, Math.min(irrfRestante, antesDoIrrf));
    irrfRestante = roundCents(irrfRestante - irrf);
    if (mes === competencia) {
      const parcela13 = primeiro ? num(f.valor_adiantamento_13) : 0;
      return { dias, ferias, terco, abono, tercoAbono, inss, irrf, pago: roundCents(antesDoIrrf - irrf), parcela13 };
    }
    antes += dias;
  }
  return null;
}

/** O que a folha grava em `folha_itens.detalhes.ferias`, para a tela avisar. */
export const marcaFerias = ({ dias, semAprovacao, semPagamento }: FeriasNoMes) => ({ dias, semAprovacao, semPagamento });

/** Junta as férias da empresa por pessoa. Só entram as que tocam o mês. */
export function feriasDoMes(registros: FeriasRegistro[], competencia: string): Map<string, FeriasNoMes> {
  const porPessoa = new Map<string, FeriasNoMes>();
  let semRecibo = 0;
  for (const f of registros) {
    if (f.cancelado === true || diasDentro(f, competencia) === 0) continue;
    const status = f.status ?? 'solicitada';
    const concedida = CONCEDIDAS.includes(status);
    if (!concedida && !EM_PEDIDO.includes(status)) continue;
    const r: FeriasNoMes = porPessoa.get(f.colaborador_id) ?? {
      dias: 0,
      inss: 0,
      irrf: 0,
      eventos: [],
      semAprovacao: false,
      semPagamento: false,
    };
    porPessoa.set(f.colaborador_id, r);
    if (!concedida) {
      r.semAprovacao = true;
      continue;
    }
    // Férias sempre têm INSS: sem ele o recibo ficou pela metade, e o líquido sairia negativo.
    if (num(f.valor_ferias) <= 0 || num(f.descontos_inss) <= 0) {
      semRecibo += 1;
      continue;
    }
    const p = parteDoMes(f, competencia.slice(0, 7))!;
    r.dias += p.dias;
    r.inss = somaCents([r.inss, p.inss]);
    r.irrf = somaCents([r.irrf, p.irrf]);
    r.semPagamento ||= !f.pagamento_confirmado_em;
    const linha = (codigo: string, descricao: string, valor: number, bases = '') => {
      if (valor <= 0) return;
      r.eventos.push({
        codigo,
        descricao,
        tipo: /^(5|1054|1055)/.test(codigo) ? 'desconto' : 'provento',
        valor,
        incideInss: bases.includes('I'),
        incideIrrf: false,
        incideFgts: bases.includes('F'),
      });
    };
    // O recibo guarda férias e 1/3 já em dobro: com a chave ligada, metade sai das bases.
    const dobra = dobraForaDoInss() && f.periodo?.em_dobra === true;
    const metade = (v: number) => (dobra ? roundCents(v / 2) : 0);
    linha('1050', `Férias (${p.dias} dias)`, roundCents(p.ferias - metade(p.ferias)), 'IF');
    linha('1051', '1/3 Constitucional Férias', roundCents(p.terco - metade(p.terco)), 'IF');
    linha('1057', 'Dobra das férias vencidas (CLT, art. 137)', somaCents([metade(p.ferias), metade(p.terco)]));
    linha('1052', 'Abono Pecuniário', p.abono);
    linha('1053', '1/3 sobre Abono', p.tercoAbono);
    linha('1056', '1ª parcela do 13º paga com as férias', p.parcela13, 'F');
    linha('1054', 'INSS Férias (descontado no recibo)', p.inss);
    linha('1055', 'IRRF Férias (descontado no recibo)', p.irrf);
    linha('5018', 'Férias já pagas no recibo', p.pago);
    linha('5019', '1ª parcela do 13º já paga com as férias', p.parcela13);
  }
  if (semRecibo > 0) throw new FeriasSemReciboError(semRecibo, competencia);
  return porPessoa;
}
>>>>>>> origin/claude/feat-lote3-261229-1055
