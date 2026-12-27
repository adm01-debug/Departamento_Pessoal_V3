import { Decimal } from 'decimal.js';
import {
  calcularINSS as _inss,
  calcularIRRF as _irrf,
  calcularFGTS as _fgts,
  tabelaINSS,
  tabelaIRRF,
} from '@/calculators/impostos';
import { calcularHorasExtras, calcularDSR, calcular13Salario, calcularAdicionalNoturno } from '@/calculators';
import { divisorSemDia, type Referencia } from '@/calculators/tabelas';
import { salarioFamilia } from '../../supabase/functions/_shared/salarioFamilia';
import { calcular13 } from '../../supabase/functions/_shared/decimoTerceiro';
import { diasTrabalhados, salarioSemFerias, type FeriasNoMes } from '../../supabase/functions/_shared/feriasNaFolha';

// Configure Decimal for financial precision
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export interface CalculoResultado {
  proventos: number;
  descontos: number;
  liquido: number;
  inss: number;
  irrf: number;
  fgts: number;
  horasExtras?: number;
  horasFalta?: number;
  dsr?: number;
  decimoTerceiro?: number;
  faixaInss: string;
  faixaIrrf: string;
  detalheEventos?: Array<{
    codigo: string;
    descricao: string;
    tipo: 'provento' | 'desconto';
    valor: number;
  }>;
  // Bases efetivamente tributadas — podem diferir do bruto quando a rubrica
  // nao incide em uma das tres (ex.: salario-familia nao incide em nenhuma).
  baseInss?: number;
  baseIrrf?: number;
  baseFgts?: number;
}

export interface CalculoParams {
  adicionais?: number;
  descontosExtras?: number;
  dependentes?: number;
  horasExtras50?: number;
  horasExtras100?: number;
  horasNoturnas?: number;
  // Percentual do adicional noturno (CLT art. 73 fixa 20%; CCT pode elevar a
  // 30/40%). Ausente = 20%, que preserva o resultado das competências já pagas.
  percentualNoturno?: number;
  meses13?: number;
  parcela13?: 1 | 2;
  jornada?: number;
  horasFalta?: number;
  diasUteis?: number;
  domingosFeriados?: number;
  // Deduções adicionais da base legal do IRRF que NÃO viram linha de desconto
  // genérica (ex.: pensão alimentícia — já aparece como evento próprio).
  deducoesIrrf?: number;
  // Competência ('AAAA-MM') — seleciona a tabela de INSS/IRRF e o divisor da hora.
  competencia: Referencia;
  // Férias que caem no mês: o salário perde os dias e o recibo já pago é descontado.
  ferias?: FeriasNoMes;
  dependentesSalarioFamilia?: number;
  // Etapa 129/130/131 (rubricas_folha.incide_*): a rubrica declara em qual base
  // o provento entra. Ausente = incide (comportamento historico), para que
  // evento sem rubrica cadastrada nao mude de resultado.
  eventos?: EventoCalculoFolha[];
}

export interface EventoCalculoFolha {
  codigo: string;
  descricao: string;
  tipo: 'provento' | 'desconto';
  valor: number;
  incideInss?: boolean;
  incideIrrf?: boolean;
  incideFgts?: boolean;
}

function descreverFaixaInss(salarioBruto: number, competencia: Referencia): string {
  const { faixas, teto } = tabelaINSS(competencia);
  if (salarioBruto >= teto) return 'Teto (14%)';
  const faixa = faixas.find((f) => salarioBruto <= f.limite) || faixas[faixas.length - 1];

  return `${(faixa.aliquota * 100).toFixed(1).replace('.0', '')}%`;
}

function descreverFaixaIrrf(base: number, competencia: Referencia): string {
  const { faixas } = tabelaIRRF(competencia);
  if (base <= faixas[0].limite) return 'Isento';
  for (const f of faixas) {
    if (base <= f.limite) return `${(f.aliquota * 100).toFixed(1).replace('.0', '')}%`;
  }
  return '27.5%';
}

export const folhaCalc = {
  calcularINSS: (salarioBruto: number, competencia: Referencia): { valor: number; faixa: string } => ({
    valor: _inss(salarioBruto, competencia),
    faixa: descreverFaixaInss(salarioBruto, competencia),
  }),

  calcularIRRF: (
    salarioBruto: number,
    inss: number,
    dependentes = 0,
    outrasDeducoes = 0,
    competencia: Referencia,
    inssDescontado?: number
  ): { valor: number; faixa: string } => {
    const valor = _irrf(salarioBruto, dependentes, outrasDeducoes, false, competencia, inssDescontado);
    const base = salarioBruto - inss - dependentes * tabelaIRRF(competencia).dependente - outrasDeducoes;
    return { valor, faixa: descreverFaixaIrrf(base, competencia) };
  },

  calcularFGTS: (salarioBruto: number): number => _fgts(salarioBruto),

  calcularHorasExtras,
  calcularDSR,
  calcular13Salario,

  processar: (salarioBase: number, params: CalculoParams): CalculoResultado => {
    const {
      adicionais = 0,
      descontosExtras = 0,
      dependentes = 0,
      horasExtras50 = 0,
      horasExtras100 = 0,
      horasNoturnas = 0,
      percentualNoturno = 20,
      meses13 = 0,
      parcela13,
      horasFalta = 0,
      diasUteis = 26,
      domingosFeriados = 4,
      deducoesIrrf = 0,
      competencia,
      ferias,
      dependentesSalarioFamilia = 0,
      eventos = [],
    } = params;
    const jornada = params.jornada ?? divisorSemDia(competencia);

    const detalheEventos: EventoCalculoFolha[] = [];

    // 1. Proventos Fixos
    const diasFerias = ferias?.dias ?? 0;
    detalheEventos.push({
      codigo: '1000',
      descricao: diasFerias > 0 ? `Salário (${diasTrabalhados(String(competencia), diasFerias)} dias)` : 'Salário Base',
      tipo: 'provento',
      valor: salarioSemFerias(salarioBase, String(competencia), diasFerias),
    });
    ferias?.eventos.forEach((ev) => detalheEventos.push(ev));

    // 2. Horas Extras
    const valorHE50 = calcularHorasExtras(salarioBase, jornada, horasExtras50, 0.5);
    if (valorHE50 > 0)
      detalheEventos.push({ codigo: '1001', descricao: 'Horas Extras 50%', tipo: 'provento', valor: valorHE50 });

    const valorHE100 = calcularHorasExtras(salarioBase, jornada, horasExtras100, 1.0);
    if (valorHE100 > 0)
      detalheEventos.push({ codigo: '1002', descricao: 'Horas Extras 100%', tipo: 'provento', valor: valorHE100 });

    const totalHE = new Decimal(valorHE50).plus(valorHE100).toNumber();

    // 2b. Adicional noturno (CLT art. 73) — horas trabalhadas 22h–05h.
    // Uma única fórmula no projeto: delega para `calcularAdicionalNoturno`
    // (que já aplica a hora noturna reduzida, 60/52.5) em vez de manter aqui
    // uma cópia com o percentual travado em 20% e ignorar a CCT.
    const valorNoturno = calcularAdicionalNoturno(salarioBase, horasNoturnas, jornada, percentualNoturno);
    if (valorNoturno > 0)
      detalheEventos.push({
        codigo: '1004',
        descricao: 'Adicional Noturno 20%',
        tipo: 'provento',
        valor: valorNoturno,
      });

    // 3. DSR
    const dsr = diasUteis > 0 && domingosFeriados > 0 ? calcularDSR(totalHE, diasUteis, domingosFeriados) : 0;
    if (dsr > 0)
      detalheEventos.push({ codigo: '1003', descricao: 'DSR sobre Horas Extras', tipo: 'provento', valor: dsr });

    // 4. 13º Salário: tem INSS e IRRF próprios, só na 2ª parcela, sobre o valor
    // cheio e fora da base do salário do mês. Na 1ª parcela só há FGTS.
    let decimoTerceiro = 0;
    if (parcela13) {
      const r13 = calcular13({
        salarioBase,
        avos: meses13 || 12,
        parcela: parcela13 === 1 ? '1' : '2',
        dependentes,
        competencia,
      });
      decimoTerceiro = r13.valorParcela;
      detalheEventos.push({
        // '1012' é o adicional de periculosidade: a 2ª parcela não pode usá-lo.
        codigo: parcela13 === 1 ? '1011' : '1014',
        descricao: `13º Salário - ${parcela13}ª Parcela`,
        tipo: 'provento',
        valor: decimoTerceiro,
        incideInss: false,
        incideIrrf: false,
      });
      if (r13.inss > 0)
        detalheEventos.push({ codigo: '5021', descricao: 'INSS sobre 13º', tipo: 'desconto', valor: r13.inss });
      if (r13.irrf > 0)
        detalheEventos.push({ codigo: '5022', descricao: 'IRRF sobre 13º', tipo: 'desconto', valor: r13.irrf });
    }

    // 5. Adicionais
    if (adicionais > 0) {
      detalheEventos.push({ codigo: '1050', descricao: 'Adicionais Diversos', tipo: 'provento', valor: adicionais });
    }

    // 6. Faltas
    const valorFaltas =
      jornada > 0 ? new Decimal(salarioBase).div(jornada).mul(horasFalta).toDecimalPlaces(2).toNumber() : 0;
    if (valorFaltas > 0) {
      detalheEventos.push({ codigo: '5005', descricao: 'Faltas e Atrasos', tipo: 'desconto', valor: valorFaltas });
    }

    // 7. Eventos Customizados
    eventos.forEach((ev) => detalheEventos.push(ev));

    // Salário-família: depois de todos os proventos, porque o limite é a remuneração do mês.
    // Etapa 131: benefício previdenciário, fora das bases de INSS, IRRF e FGTS
    // (Decreto 3.048/99, art. 214 §9º, I).
    const cotaFamilia = salarioFamilia(dependentesSalarioFamilia, salarioBase, detalheEventos, competencia);
    if (cotaFamilia > 0)
      detalheEventos.push({
        codigo: '1010',
        descricao: 'Salário-Família',
        tipo: 'provento',
        valor: cotaFamilia,
        incideInss: false,
        incideIrrf: false,
        incideFgts: false,
      });

    const proventos = detalheEventos
      .filter((e) => e.tipo === 'provento')
      .reduce((acc, curr) => acc.plus(curr.valor), new Decimal(0))
      .toNumber();

    // 8. Cálculo de Impostos
    // Etapa 129/130/131: cada base soma só os proventos cuja rubrica incide
    // nela. `flag !== false` mantém o comportamento anterior para evento sem
    // rubrica cadastrada (o campo não vem) — nada muda fora do que a rubrica
    // declara. Faltas reduzem a remuneração, então saem das três bases.
    const somaBase = (flag: 'incideInss' | 'incideIrrf' | 'incideFgts') => {
      const bruto = detalheEventos
        .filter((e) => e.tipo === 'provento' && (e as EventoCalculoFolha)[flag] !== false)
        .reduce((acc, curr) => acc.plus(curr.valor), new Decimal(0));
      return Decimal.max(0, bruto.minus(valorFaltas)).toDecimalPlaces(2).toNumber();
    };
    const baseInss = somaBase('incideInss');
    const baseIrrf = somaBase('incideIrrf');
    const baseFgts = somaBase('incideFgts');

    // O INSS é um só no mês; o que o recibo de férias já descontou não se cobra de novo.
    const inssFerias = ferias?.inss ?? 0;
    const { valor: inssDoMes, faixa: faixaInss } = folhaCalc.calcularINSS(baseInss, competencia);
    const inssDaFolha = Decimal.max(0, new Decimal(inssDoMes).minus(inssFerias)).toNumber();
    detalheEventos.push({ codigo: '5000', descricao: 'Desconto INSS', tipo: 'desconto', valor: inssDaFolha });

    const { valor: irrfDaFolha, faixa: faixaIrrf } = folhaCalc.calcularIRRF(
      baseIrrf,
      inssDaFolha,
      dependentes,
      descontosExtras + deducoesIrrf,
      competencia,
      diasFerias > 0 ? inssDaFolha : undefined
    );
    if (irrfDaFolha > 0)
      detalheEventos.push({ codigo: '5001', descricao: 'Desconto IRRF', tipo: 'desconto', valor: irrfDaFolha });

    // 9. FGTS (Encargo)
    const fgts = folhaCalc.calcularFGTS(baseFgts);

    // 10. Descontos Extras
    if (descontosExtras > 0) {
      detalheEventos.push({
        codigo: '5099',
        descricao: 'Descontos Diversos',
        tipo: 'desconto',
        valor: descontosExtras,
      });
    }

    const descontos = detalheEventos
      .filter((e) => e.tipo === 'desconto')
      .reduce((acc, curr) => acc.plus(curr.valor), new Decimal(0))
      .toNumber();

    const liquido = new Decimal(proventos).minus(descontos).toDecimalPlaces(2).toNumber();

    return {
      proventos,
      descontos,
      liquido,
      // Do mês inteiro, com a parte que o recibo de férias já descontou.
      inss: new Decimal(inssDaFolha).plus(inssFerias).toNumber(),
      irrf: new Decimal(irrfDaFolha).plus(ferias?.irrf ?? 0).toNumber(),
      fgts,
      baseInss,
      baseIrrf,
      baseFgts,
      horasExtras: totalHE,
      horasFalta,
      dsr,
      decimoTerceiro,
      faixaInss,
      faixaIrrf,
      detalheEventos,
    };
  },
};
