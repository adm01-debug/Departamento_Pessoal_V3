// Motor puro da rescisão (Deno) — espelho portado de
// src/utils/rescisaoCalc.ts::calcularRescisaoCore (motor único do front).
// Edge functions não podem importar de src/: qualquer mudança no motor
// canônico exige porte manual para este arquivo (mesmas regras/valores).
import { roundCents, somaCents, truncCents } from '../_shared/money.ts';
import { calcularINSS } from '../_shared/inss.ts';
import { calcIRRF } from '../_shared/irrf.ts';
<<<<<<< HEAD
import { avosDesdeInicio } from '../_shared/avos.ts';
import { type DecimoTerceiroPago, decimoTerceiroNaRescisao, encargoDo13 } from '../_shared/decimoTerceiroRescisao.ts';
import { conferirTabelas } from '../_shared/tabelasLegais.ts';
import { OBSERVACAO_SEGURO, parcelaSeguroDesemprego, SEGURO_SEM_TABELA } from '../_shared/seguroDesemprego.ts';
||||||| 451674af61
=======
import { avosDesdeInicio, avosMesCivil } from '../_shared/avos.ts';
import { conferirTabelas } from '../_shared/tabelasLegais.ts';
import { OBSERVACAO_SEGURO, parcelaSeguroDesemprego, SEGURO_SEM_TABELA } from '../_shared/seguroDesemprego.ts';
>>>>>>> origin/claude/feat-lote3-261229-1055

// Etapa 117: mesma politica do motor do front (src/utils/rescisaoCalc.ts).
// Verba de pagamento arredonda half-up; encargo (FGTS, multa do FGTS, INSS,
// IRRF) trunca. Somas sempre em centavos inteiros.
export const round2 = roundCents;
export const trunc2 = truncCents;
const DIA_MS = 1000 * 60 * 60 * 24;

<<<<<<< HEAD
/** Avos de férias, contados da admissão. O 13º conta o mês do calendário (`decimoTerceiroRescisao.ts`). */
export const calcularAvos = avosDesdeInicio;
||||||| 451674af61
// Salário mínimo por exercício — piso do seguro-desemprego (art. 5º da Lei
// 7.998/1990). Antes era uma constante única de 2026 aplicada a qualquer
// competência: quando o mínimo mudasse, o piso do cálculo continuaria o valor
// velho, em silêncio. Fail-closed como _shared/inss.ts: ano sem valor
// homologado é erro explícito, nunca o piso do exercício errado.
const SALARIO_MINIMO_POR_ANO: Record<string, number> = {
  '2024': 1412.00,
  '2025': 1518.00,
  '2026': 1621.00,
  '2027': 1743.00, // Decreto nº 13.219/2026
};

export function salarioMinimoDe(referencia: string): number {
  const valor = SALARIO_MINIMO_POR_ANO[referencia.slice(0, 4)];
  if (!valor) {
    throw new Error(`Salário mínimo não homologado para a referência ${referencia}`);
  }
  return valor;
}

// Seguro-desemprego 2026 — espelha FAIXAS_SEGURO_DESEMPREGO_2026 de
// src/calculators/tabelas.ts (as faixas em si seguem anuais: ver
// docs/qa/04-PLANO.md etapa 112).
const SEGURO_DESEMPREGO = {
  faixa1Limite: 2041.39,
  faixa1Mult: 0.8,
  faixa2Limite: 3402.65,
  faixa2Base: 1633.10,
  faixa2Mult: 0.5,
  teto: 2313.74,
};

// Avos proporcionais (CLT): fração >= 15 dias conta como mês integral.
// Portado de src/utils/rescisaoCalc.ts::calcularAvos (motor canônico).
export function calcularAvos(inicio: Date, fim: Date): number {
  if (fim < inicio) return 0;
  let meses = (fim.getFullYear() - inicio.getFullYear()) * 12;
  meses += fim.getMonth() - inicio.getMonth();
  const diaInicio = inicio.getDate();
  const diaFim = fim.getDate();
  if (diaFim < diaInicio - 1) {
    meses--;
  }
  const anoRef = inicio.getFullYear();
  const mesRef = inicio.getMonth() + meses;
  const ultimoDiaMesRef = new Date(anoRef, mesRef + 1, 0).getDate();
  const dataReferencia = new Date(anoRef, mesRef, Math.min(inicio.getDate(), ultimoDiaMesRef));
  const diffTime = fim.getTime() - dataReferencia.getTime();
  const diasRestantes = Math.floor(diffTime / DIA_MS);
  return diasRestantes >= 15 ? meses + 1 : meses;
}
=======
/** Avos de férias, contados da admissão. O 13º usa `avosMesCivil` (mês do calendário). */
export const calcularAvos = avosDesdeInicio;
>>>>>>> origin/claude/feat-lote3-261229-1055

// Anos completos de serviço pela regra do aniversário (Lei 12.506/2011).
function anosCompletosServico(inicio: Date, fim: Date): number {
  let anos = fim.getFullYear() - inicio.getFullYear();
  const aniversario = new Date(fim.getFullYear(), inicio.getMonth(), inicio.getDate());
  if (fim < aniversario) anos--;
  return Math.max(0, anos);
}

// Normaliza aliases legados e os valores do enum `tipo_desligamento`
// ('acordo', 'fim_contrato') para o tipo canônico do motor.
export function normalizarTipoRescisao(tipo: string): string {
  switch (tipo) {
    case 'com_justa_causa':
      return 'justa_causa';
    case 'acordo':
      return 'acordo_mutuo';
    case 'fim_contrato':
      return 'termino_contrato';
    default:
      return tipo;
  }
}

export interface RescisaoMotorParams {
  salarioBase: number;
  dataAdmissao: string;
  dataDesligamento: string;
  tipo: string;
  avisoTrabalhado: boolean;
  feriasVencidas: boolean;
  saldoFGTS: number;
  dependentes?: number;
  diasAvisoNaoCumpridos?: number;
  dataFimContrato?: string;
  terminoIniciativa?: 'empregador' | 'empregado' | 'natural';
  dataPagamento?: string;
  /** Art. 480 CLT: perdas reais apuradas do empregador (teto = valor do
   *  art. 479). Omitido: presume-se o teto (cenário conservador). */
  indenizacaoArt480Prejuizo?: number;
  /** 13º do ano já pago. Quem chama precisa perguntar: omitido, a conta paga o ano inteiro. */
  decimoTerceiroPago?: DecimoTerceiroPago;
}

/**
 * Porte 1:1 de calcularRescisaoCore (src/utils/rescisaoCalc.ts).
 * `referencia` (data do desligamento) escolhe a tabela INSS do ano.
 */
export function calcularRescisaoMotor(p: RescisaoMotorParams) {
  const { salarioBase, dataAdmissao, dataDesligamento } = p;
  if (!(salarioBase > 0)) throw new Error('Salário deve ser maior que zero');

  const adm = new Date(dataAdmissao + 'T00:00:00');
  const desl = new Date(dataDesligamento + 'T00:00:00');
  if (isNaN(adm.getTime()) || isNaN(desl.getTime())) throw new Error('Datas inválidas');
  if (desl < adm) throw new Error('Data de desligamento não pode ser anterior à admissão');

  const tipo = normalizarTipoRescisao(p.tipo);
  const terminoIniciativa = p.terminoIniciativa ?? 'empregador';

  // Antecipação de contrato a prazo exige a data prevista de fim (479/480);
  // 'natural' dispensa. Portado de rescisaoCalc.ts — evita zero silencioso.
  if (tipo === 'termino_contrato' && terminoIniciativa !== 'natural' && !p.dataFimContrato) {
    throw new Error('Informe a data prevista de fim do contrato (arts. 479/480 CLT)');
  }
  const referencia = dataDesligamento;

  // 1. Saldo de salário (Art. 4º CLT)
  const diasNoMes = new Date(desl.getFullYear(), desl.getMonth() + 1, 0).getDate();
  const diasTrabalhados = desl.getDate();
  const saldoSalario = round2((salarioBase / diasNoMes) * diasTrabalhados);

  // 2. Aviso prévio (Lei 12.506/2011) — anos completos de serviço.
  const anosServico = anosCompletosServico(adm, desl);
  const diasAviso = Math.min(90, 30 + anosServico * 3);

  // Projeção do aviso INDENIZADO nos avos (OJ 82 SDI-I TST): 100% em
  // sem_justa_causa, 50% no acordo (484-A) e na culpa recíproca (Súm. 14 TST).
  let diasAvisoIndenizados = 0;
  if (!p.avisoTrabalhado) {
    if (tipo === 'sem_justa_causa') {
      diasAvisoIndenizados = diasAviso;
    } else if (tipo === 'acordo_mutuo' || tipo === 'culpa_reciproca') {
      diasAvisoIndenizados = diasAviso / 2;
    }
  }
  const dataFimProjetada = new Date(desl);
  dataFimProjetada.setDate(dataFimProjetada.getDate() + diasAvisoIndenizados);

  const avisoIndenizado = round2((salarioBase / 30) * diasAvisoIndenizados);

  // 2b. Pedido de demissão sem aviso cumprido — desconto (art. 487 §2º CLT).
  const diasAvisoNaoCumpridos =
    tipo === 'pedido_demissao'
      ? Math.min(30, Math.max(0, p.diasAvisoNaoCumpridos ?? (p.avisoTrabalhado ? 0 : 30)))
      : 0;
  const descontoAvisoPrevio = round2((salarioBase / 30) * diasAvisoNaoCumpridos);

  // 3. Férias (Art. 146 CLT) com projeção; período completado pela projeção
  // paga 12/12, exceto quando ferias_vencidas já cobre o período (dedup).
  const mesesFerias = calcularAvos(adm, dataFimProjetada);
  const avosResto = mesesFerias % 12;
  const completouPeriodo = mesesFerias > 0 && avosResto === 0;
  const mesesFeriasPagos = avosResto || (completouPeriodo && !p.feriasVencidas ? 12 : 0);
  let feriasProporcionais = 0;
  if (tipo !== 'justa_causa') {
    feriasProporcionais = round2((salarioBase / 12) * mesesFeriasPagos);
    if (tipo === 'culpa_reciproca') {
      feriasProporcionais = round2(feriasProporcionais / 2);
    }
  }
  // Férias vencidas são devidas inclusive na justa causa (art. 146).
  const feriasVencidasValor = p.feriasVencidas ? salarioBase : 0;
  const tercoFerias = round2((feriasProporcionais + feriasVencidasValor) / 3);

<<<<<<< HEAD
  // 4. 13º: ano da saída, avo do ano seguinte e o que já foi pago.
  const decimo = decimoTerceiroNaRescisao({
    salario: salarioBase,
    admissao: adm,
    desligamento: desl,
    fimProjetado: dataFimProjetada,
    parte: tipo === 'justa_causa' ? 0 : tipo === 'culpa_reciproca' ? 0.5 : 1,
    pago: p.decimoTerceiroPago,
  });
  const decimoTerceiro = decimo.provento;
||||||| 451674af61
  // 4. 13º proporcional (Lei 4.090/62) — ano-base do desligamento.
  const inicioAno = new Date(desl.getFullYear(), 0, 1);
  const dataBase13 = adm > inicioAno ? adm : inicioAno;
  const meses13 = Math.min(12, calcularAvos(dataBase13, dataFimProjetada));
  let decimoTerceiro = 0;
  if (tipo !== 'justa_causa' && tipo !== 'culpa_reciproca') {
    decimoTerceiro = round2((salarioBase / 12) * meses13);
  } else if (tipo === 'culpa_reciproca') {
    decimoTerceiro = round2(((salarioBase / 12) * meses13) / 2);
  }
=======
  // 4. 13º proporcional (Lei 4.090/62) — ano-base do desligamento.
  const inicioAno = new Date(desl.getFullYear(), 0, 1);
  const dataBase13 = adm > inicioAno ? adm : inicioAno;
  const meses13 = Math.min(12, avosMesCivil(dataBase13, dataFimProjetada));
  let decimoTerceiro = 0;
  if (tipo !== 'justa_causa' && tipo !== 'culpa_reciproca') {
    decimoTerceiro = round2((salarioBase / 12) * meses13);
  } else if (tipo === 'culpa_reciproca') {
    decimoTerceiro = round2(((salarioBase / 12) * meses13) / 2);
  }
>>>>>>> origin/claude/feat-lote3-261229-1055

  // 5. Indenizações arts. 479/480 CLT — 50% dos dias restantes do contrato a prazo.
  let indenizacaoArt479 = 0;
  let indenizacaoArt480 = 0;
  if (tipo === 'termino_contrato' && p.dataFimContrato) {
    const fimPrevisto = new Date(p.dataFimContrato + 'T00:00:00');
    if (!isNaN(fimPrevisto.getTime())) {
      const diasRestantes = Math.ceil((fimPrevisto.getTime() - desl.getTime()) / DIA_MS);
      if (diasRestantes > 0) {
        // Art. 479/480: truncado de prop?sito (teto de responsabilidade das
        // partes) ? mesmo crit?rio do motor do front.
        const valor = trunc2((salarioBase / 30) * diasRestantes * 0.5);
        if (terminoIniciativa === 'empregado') {
          // Art. 480: indenização limitada às perdas apuradas, teto = 479.
          indenizacaoArt480 =
            p.indenizacaoArt480Prejuizo != null
              ? trunc2(Math.min(Math.max(0, p.indenizacaoArt480Prejuizo), valor))
              : valor;
        } else if (terminoIniciativa !== 'natural') {
          indenizacaoArt479 = valor;
        }
      }
    }
  }

  // 6. FGTS + multa (Art. 18 Lei 8.036/90) — multa FORA do líquido (GRRF).
  const fgtsRescisao = trunc2(Math.max(0, saldoSalario + avisoIndenizado + decimo.baseFgts) * 0.08);
  let multaFGTS = 0;
  // A multa de 40% só existe em dispensa sem justa causa: o término no prazo
  // natural (ou o pedido do empregado) não é dispensa — saque sem multa.
  if (tipo === 'sem_justa_causa' || indenizacaoArt479 > 0) {
    multaFGTS = trunc2((p.saldoFGTS + fgtsRescisao) * 0.40);
  } else if (tipo === 'acordo_mutuo' || tipo === 'culpa_reciproca') {
    multaFGTS = trunc2((p.saldoFGTS + fgtsRescisao) * 0.20);
  }

  // 7. Multa art. 477 §8º — pagamento após 10 dias corridos do desligamento.
  let multa477 = 0;
  if (p.dataPagamento) {
    const pagamento = new Date(p.dataPagamento + 'T00:00:00');
    if (!isNaN(pagamento.getTime()) && Math.floor((pagamento.getTime() - desl.getTime()) / DIA_MS) > 10) {
      multa477 = round2(salarioBase);
    }
  }

  // 8. Totais e descontos.
  // Etapa 117: soma em centavos, arredondando uma vez no fim.
  const totalProventos = round2(
    somaCents([
      saldoSalario + avisoIndenizado + feriasVencidasValor + feriasProporcionais + tercoFerias + decimoTerceiro + indenizacaoArt479 + multa477,
    ]),
  );
  const tabelasProvisorias = conferirTabelas(referencia, ['INSS', 'IRRF']);
  const inssA = calcularINSS(saldoSalario, referencia);
  const inssB = encargoDo13((base) => calcularINSS(base, referencia), decimo);
  const inss = somaCents([inssA, inssB]);
  const irrfA = calcIRRF(saldoSalario, p.dependentes ?? 0, referencia);
<<<<<<< HEAD
  // Dependentes também abatem do 13º, que é tributado em separado (Lei 8.134/1990, art. 16, IV).
  const irrfB = encargoDo13((base) => calcIRRF(base, p.dependentes ?? 0, referencia), decimo);
||||||| 451674af61
  const irrfB = calcIRRF(decimoTerceiro, 0, referencia);
=======
  // Dependentes também abatem do 13º, que é tributado em separado (Lei 8.134/1990, art. 16, IV).
  const irrfB = calcIRRF(decimoTerceiro, p.dependentes ?? 0, referencia);
>>>>>>> origin/claude/feat-lote3-261229-1055
  const irrf = somaCents([irrfA, irrfB]);
  const totalDescontos = round2(somaCents([inss, irrf, descontoAvisoPrevio, indenizacaoArt480, decimo.adiantamento]));
  // Descontos > proventos → saldo devedor do empregado (art. 480), não
  // líquido negativo (chk_desligamentos_valores_nao_negativos rejeitaria).
  const totalLiquido = Math.max(0, round2(totalProventos - totalDescontos));
  const saldoDevedor = Math.max(0, round2(totalDescontos - totalProventos));

  // 9. Informativos — saque FGTS e seguro-desemprego.
  const fgtsSaquePercentual =
    tipo === 'acordo_mutuo'
      ? 0.8
      : tipo === 'justa_causa' ||
          tipo === 'pedido_demissao' ||
          (tipo === 'termino_contrato' && terminoIniciativa === 'empregado')
        ? 0
        : 1;

  const avosServico = calcularAvos(adm, desl);
  const dispensaInvoluntaria =
    tipo === 'sem_justa_causa' ||
    tipo === 'culpa_reciproca' ||
    (tipo === 'termino_contrato' && terminoIniciativa !== 'empregado');
  const seguroElegivel = dispensaInvoluntaria && avosServico >= 12;
  const valorParcela = seguroElegivel ? parcelaSeguroDesemprego(salarioBase, referencia) : 0;

  return {
    saldoSalario,
    avisoIndenizado,
    descontoAvisoPrevio,
    feriasVencidas: feriasVencidasValor,
    feriasProporcionais,
    tercoFerias,
    decimoTerceiro,
    decimoTerceiroAnoSeguinte: decimo.valorAnoSeguinte,
    adiantamentoDecimoTerceiro: decimo.adiantamento,
    decimoTerceiroPagoAMais: decimo.pagoAMais,
    indenizacaoArt479,
    indenizacaoArt480,
    multa477,
    multaFGTS,
    fgtsRescisao,
    fgtsSaquePercentual,
    seguroDesemprego: {
      elegivel: seguroElegivel,
      parcelas: seguroElegivel ? (avosServico >= 24 ? 5 : 4) : 0,
      valorParcela,
      observacao: (valorParcela === null ? SEGURO_SEM_TABELA : '') + OBSERVACAO_SEGURO,
    },
    totalProventos,
    inss,
    irrf,
    totalDescontos,
    totalLiquido,
    saldoDevedor,
    diasTrabalhados,
    mesesFerias: mesesFeriasPagos,
    meses13: decimo.avosAno,
    meses13AnoSeguinte: decimo.avosAnoSeguinte,
    decimoTerceiroPago: p.decimoTerceiroPago ?? null,
    diasAviso,
    diasAvisoNaoCumpridos,
    ...(tabelasProvisorias.length > 0 ? { tabelasProvisorias } : {}),
    timestamp: new Date().toISOString(),
  };
}
